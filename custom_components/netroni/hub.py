"""Keeps one connection to an XP-Master and a local copy of its config and light states."""
from __future__ import annotations

import asyncio
import logging
import random
import time
from collections.abc import Callable
from datetime import timedelta

from homeassistant.components import persistent_notification
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er, issue_registry as ir
from homeassistant.helpers.event import async_track_time_interval

from .client import AuthFailed, CannotConnect, CommandError, _hex, async_entry_token, client_for_entry
from .const import (
    API_VERSION,
    CONF_FINGERPRINT,
    CONF_NEXT_FINGERPRINT,
    DOMAIN,
    FEATURE_KNX_DEVICES,
    FEATURE_XPOE,
    LINK_MODEL,
    LINK_POLL_SECONDS,
    PORTS_PER_MINI,
    PRODUCT_KNX,
    PRODUCT_X_POE,
)

_LOGGER = logging.getLogger(__name__)

MAX_RECONNECT_DELAY = 30
STABLE_AFTER = 60  # s connected before a lost connection starts the backoff afresh
OFFLINE_ISSUE = "mini_offline_"
REPLACE_ISSUE = "mini_new_"  # Repairs issue: is this new XP-Mini replacing one that is offline?
PACK_OFFLINE_ISSUE = "pack_offline_"
PACK_REPLACE_ISSUE = "pack_new_"  # the same for X-Packs
LINK_OFFLINE_ISSUE = "link_offline_"  # the XP-Link behind the XP-Master no longer answers (followed by its chip id)
LINK_OFFLINE_POLLS = 2  # link/get answers without it in a row before that is said (about 30 s)
PACK_CLEARED_ISSUE = "pack_cleared_"  # an X-Pack from another installation: its buttons were cleared
# X-PoE switches: one Repairs issue per switch at most, named by what is the matter with it.
XPOE_ISSUE = "xpoe_"  # followed by the kind and the switch's uid ("xpoe_login_0000:F8DC7A32573F")
XPOE_ISSUE_KINDS = ("offline", "certificate", "login", "address")


def uid_text(uid: str) -> str:
    """A 64-bit id as the other devices show theirs: "A171EFC2D946B732" -> "A171:EFC2D946B732"."""
    return f"{uid[:4]}:{uid[4:]}" if len(uid) == 16 and ":" not in uid else uid


def pack_name(pack: dict) -> str:
    """An X-Pack's name, or for one without: "X-Pack" and its id's last 4 ("X-Pack AD2A"), with the
    "-2" of a unit replaced and connected again ("X-Pack AD2A-2"). A unit offered as a replacement is
    named by the unit itself, its own UID's last 4 ("X-Pack 4E26"): never its "-2" id or the name it
    carries over (the user, 2026-11-12)."""
    if pack.get("replace_candidate"):
        return f"X-Pack {(pack.get('hardware_uid') or pack.get('uid', ''))[-4:]}"
    if pack.get("name"):
        return pack["name"]
    uid = pack.get("uid", "")
    base, dash, n = uid.rpartition("-")
    if dash and n.isdigit():
        return f"X-Pack {base[-4:]}-{n}"
    return f"X-Pack {uid[-4:]}"
ALL_MINIS = "*"  # async_add_identify_listener key: every XP-Mini of this XP-Master  # Repairs issue id prefix, followed by the XP-Mini UID


class NetroniHub:
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.client = client_for_entry(hass, entry.data, on_event=self._on_event, on_disconnect=self._on_disconnect)
        self.master: dict = {}
        self.kind = "master"  # "stick": an XP-Bridge in the XP-Master's place (hello)
        self.config: dict = {}
        self.states: dict[str, dict] = {}
        self.group_states: dict[str, dict] = {}  # group id -> {"on", "brightness"}
        self.update_status: dict = {}  # XP-Master updates (update/status); empty: not supported
        self.features: frozenset[str] = frozenset()  # hello's features: what it does beyond the API version
        self.xpoe_found: list[dict] = []  # X-PoE switches seen, not added (xpoe/found): {mac, host, address, reason}
        # uid -> an X-PoE switch's own settings page (xpoe/ports' web_url), the device page's "Visit" link.
        # Asked once per switch and connection; get_config does not carry a switch's address.
        self.xpoe_web_urls: dict[str, str] = {}
        self._xpoe_asking: set[str] = set()
        self.mini_updates: dict[str, dict] = {}  # uid -> its last mini_update_status (firmware updates)
        self.pack_updates: dict[str, dict] = {}  # uid -> its last pack_update_status (X-Pack firmware)
        self.restore_offered = False  # a backup restore is offered: keep entities the settings lack
        # The XP-Link behind the XP-Master (link/get): {} when the service has none to report or is too old.
        # link_uid: the chip id of the XP-Link that has a device here; it stays while the XP-Link is away,
        # and changes only when another one connects.
        self.link: dict = {}
        self.link_uid: str | None = None
        self.link_update: dict = {}  # its last link_update_status (firmware update), {} for none
        self._link_missed = 0  # link/get answers in a row without the XP-Link (LINK_OFFLINE_POLLS)
        self._link_service_knew = False  # the service remembered the XP-Link known here (link/forget)
        self._link_supported = True  # False: the service does not know link/get
        self._link_poll: Callable[[], None] | None = None
        self.available = False
        self.master_device_id: str | None = None  # device registry id, set during setup
        self._listeners: set[Callable[[], None]] = set()
        self._identify_listeners: dict[str, set[Callable[[dict], None]]] = {}
        self._input_listeners: dict[tuple[str, int], set[Callable[[str], None]]] = {}
        self._scene_listeners: dict[str, set[Callable[[], None]]] = {}
        # Open port-identification notifications: notification id -> light entity ids.
        self.identify_notifications: dict[str, set[str]] = {}
        self._stopping = False
        # Reconnecting: a connection lost soon after it was made (a device starting up, or one short of
        # memory closing it) backs off further, so a device coming back is not hammered.
        self._connected_at = 0.0
        self._reconnect_delay = 0.0
        # Platforms add entities for new lights / XP-Minis through these (see entity.async_track).
        self._structure_listeners: set[Callable[[], None]] = set()

    @property
    def master_id(self) -> str:
        return self.master["id"]

    @property
    def entity_prefix(self) -> str:
        """What the XP-Minis', lights' and groups' unique ids start with: the installation (visiolink
        docs/ids.md), so they stay the same when the XP-Master or XP-Bridge is replaced; an older
        XP-Master without one: its id."""
        installation = self.config.get("installation") or ""
        return installation if installation.strip("0") else self.master_id

    @property
    def product(self) -> str:
        """What it is, in texts: "XP-Master" or "XP-Bridge"."""
        return "XP-Bridge" if self.kind == "stick" else "XP-Master"

    # --- lifecycle ---------------------------------------------------------

    async def async_start(self) -> None:
        await self._connect_and_sync()
        self._link_poll = async_track_time_interval(
            self.hass, self._poll_link, timedelta(seconds=LINK_POLL_SECONDS), name="netroni xp-link"
        )

    async def async_stop(self) -> None:
        self._stopping = True
        if self._link_poll is not None:
            self._link_poll()
            self._link_poll = None
        await self.client.close()

    async def _connect_and_sync(self) -> None:
        self.client.token = await async_entry_token(self.hass, self.entry.data)  # the file's may be new
        await self.client.connect()
        try:
            hello = await self.client.call("hello")
            if hello.get("api_version") != API_VERSION:
                raise CommandError(
                    "incompatible_api",
                    f"Master speaks API v{hello.get('api_version')}, integration needs v{API_VERSION}",
                )
            config = await self.client.call("get_config")
            states = await self.client.call("get_state")
            group_states = await self._group_states()
            update_status = await self._update_status()
            features = frozenset(hello.get("features") or ())
            xpoe_found = await self._xpoe_found() if FEATURE_XPOE in features else []
            self._link_supported = True  # the service may have been updated meanwhile
            link = await self._link_get()
            await self.client.call("subscribe")
            await self._take_keys(hello.get("key_rotation"))
        except (CannotConnect, CommandError):
            await self.client.close()
            raise
        self._connected_at = time.monotonic()
        changed = bool(self.config) and _structure(config) != _structure(self.config)
        old = self.config
        old_prefix = self.entity_prefix if self.config else None
        self.master, self.config, self.states = hello["master"], config, states
        self.features, self.xpoe_found = features, xpoe_found
        self.mini_updates = {m["uid"]: {"uid": m["uid"], **m["firmware_update"]}
                             for m in config.get("minis", []) if m.get("firmware_update")}
        self.kind = hello.get("kind") or "master"
        self.async_migrate_unique_ids(old_prefix)
        self._apply_renames(old)
        self.group_states = group_states
        self.update_status = update_status
        self.available = True
        if changed:  # e.g. an XP-Mini added while we were disconnected
            self._apply_structure()
        self.async_update_offline_issues()
        self._set_link(link)
        self._update_devices()  # a name, serial or firmware changed while disconnected (not only at the next event)
        self._update_hidden()
        self._notify()
        self.entry.async_create_background_task(self.hass, self.async_send_home(), "netroni home")
        self._xpoe_ask_web_urls(again=True)  # its address may have changed while we were away

    @callback
    def _apply_renames(self, old: dict) -> None:
        from .sync import async_apply_renames  # avoid an import cycle

        async_apply_renames(self.hass, self, old, self.config)

    @callback
    def _update_hidden(self) -> None:
        from .sync import async_update_hidden  # avoid an import cycle

        async_update_hidden(self.hass, self)

    async def _update_status(self) -> dict:
        try:
            return await self.client.call("update/status")
        except CommandError:  # a Netroni service from before updates, or updates disabled
            return {}

    async def _xpoe_found(self) -> list[dict]:
        """The X-PoE switches the XP-Master has seen and not added, each with the reason. Never a login."""
        try:
            return list((await self.client.call("xpoe/found")).get("found") or [])
        except CommandError:
            return []

    # --- the XP-Link ------------------------------------------------------------

    async def _link_get(self) -> dict:
        """The XP-Link and its trunk (link/get); {} from a service without it, which is not asked again."""
        if not self._link_supported:
            return {}
        try:
            return await self.client.call("link/get")
        except CommandError as err:
            if err.code != "unknown_command":
                raise
            self._link_supported = False
            return {}

    async def _poll_link(self, _now=None) -> None:
        if not self.available or not self._link_supported:
            return
        try:
            link = await self._link_get()
        except (CannotConnect, CommandError) as err:
            _LOGGER.debug("link/get failed: %s", err)
            return
        self._set_link(link)
        self._notify()

    @callback
    def _set_link(self, link: dict) -> None:
        """Take a link/get answer: a new XP-Link gets its device and entities (the one before is
        removed), and the device's firmware follows the XP-Link's."""
        self.link = link or {}
        if self.link.get("firmware_update"):  # an update going on, or the last one (after a reconnect)
            self.link_update = self.link["firmware_update"]
        uid = self.link.get("chip_id") if self.link.get("connected") else None
        if "known" in self.link:
            # A service that remembers the XP-Link (link/forget): its memory decides. The one it remembers
            # keeps its device while away, also after a restart of HA; one forgotten there (in the app)
            # goes here too.
            remembered = self.link.get("chip_id") if self.link.get("known") else None
            if remembered is None and self.link_uid and not uid and self._link_service_knew:
                self.async_forget_link()
                return
            # forgotten there only once it was remembered there: one known here before the service
            # remembered XP-Links (unplugged while it was updated) is not dropped
            self._link_service_knew = bool(remembered)
            uid = uid or remembered
        if uid and uid != self.link_uid:
            self.link_uid = uid
            if self.master_device_id:  # set up already: add its entities now (at setup the platforms do)
                self._apply_structure()
        uid = self.link_uid if self.link.get("connected") else None
        self._update_link_issue()
        firmware = self.link.get("firmware") if uid else None
        if firmware:
            device = self.device(uid)
            if device is not None and (device.sw_version != firmware or device.serial_number != uid_text(uid)):
                dr.async_get(self.hass).async_update_device(device.id, sw_version=firmware, serial_number=uid_text(uid))

    @callback
    def _update_link_issue(self) -> None:
        """A Repairs issue while the XP-Link known here no longer answers, for two looks in a row and not
        because it restarts into a new firmware. It goes when it is back, or is forgotten (the fix)."""
        if not self.link_uid or self.link_connected:
            self._link_missed = 0
        elif self.link_update.get("state") not in ("receiving", "restarting") and self._link_supported:
            self._link_missed += 1
        offline = bool(self.link_uid) and self._link_missed >= LINK_OFFLINE_POLLS
        issue_reg = ir.async_get(self.hass)
        for domain, issue_id in list(issue_reg.issues):
            if domain == DOMAIN and issue_id.startswith(LINK_OFFLINE_ISSUE) and (
                not offline or issue_id != LINK_OFFLINE_ISSUE + self.link_uid
            ):
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
        if offline:
            ir.async_create_issue(
                self.hass, DOMAIN, LINK_OFFLINE_ISSUE + self.link_uid, is_fixable=True, is_persistent=False,
                severity=ir.IssueSeverity.WARNING, translation_key="link_offline",
                translation_placeholders={"uid": uid_text(self.link_uid)},
                data={"entry_id": self.entry.entry_id, "uid": self.link_uid, "kind": "link_forget"},
            )

    async def async_forget_link_everywhere(self) -> None:
        """Forget the XP-Link on the XP-Master as well (link/forget), so the apps let go of it too; a service
        from before that command remembers nothing, then only here."""
        try:
            await self.client.call("link/forget")
        except CommandError as err:
            if err.code != "unknown_command":
                raise
        self.async_forget_link()

    @callback
    def async_forget_link(self) -> None:
        """The XP-Link was taken away on purpose: its device, entities and Repairs issue go. One that
        connects later gets a new device."""
        uid, self.link_uid, self._link_missed, self._link_service_knew = self.link_uid, None, 0, False
        if uid:
            device = self.device(uid)
            if device is not None:
                dr.async_get(self.hass).async_remove_device(device.id)
        self._update_link_issue()
        self._apply_structure()
        self._notify()

    @callback
    def async_restore_link_uid(self) -> None:
        """At setup with no XP-Link connected: keep the device of the one known before, so its
        entities stay (unavailable) instead of being removed."""
        if self.link_uid:
            return
        dev_reg = dr.async_get(self.hass)
        for device in dr.async_entries_for_config_entry(dev_reg, self.entry.entry_id):
            if device.model == LINK_MODEL:
                self.link_uid = next((i[1] for i in device.identifiers if i[0] == DOMAIN), None)
                return

    @property
    def link_connected(self) -> bool:
        """The XP-Link that has the device here is the one connected now."""
        return bool(self.link.get("connected")) and self.link.get("chip_id") == self.link_uid

    @callback
    def _xpoe_ask_web_urls(self, again: bool = False) -> None:
        """Ask xpoe/ports of each online X-PoE switch whose settings page is not known yet (again: of
        every one), in the background: its web_url becomes the device page's link."""
        if not self.has_xpoe:
            return
        for mini in self.config.get("minis", []):
            uid = mini["uid"]
            if not self.is_xpoe(mini) or not mini.get("online") or uid in self._xpoe_asking:
                continue
            if again or uid not in self.xpoe_web_urls:
                self._xpoe_asking.add(uid)
                self.entry.async_create_background_task(self.hass, self._xpoe_web_url(uid), "netroni xpoe page")

    async def _xpoe_web_url(self, uid: str) -> None:
        try:
            result = await self.client.call("xpoe/ports", uid=uid)
        except (CannotConnect, CommandError) as err:  # an older service, offline meanwhile: the next time
            _LOGGER.debug("X-PoE switch %s: its settings page is not known: %s", uid, err)
            return
        finally:
            self._xpoe_asking.discard(uid)
        url = (result or {}).get("web_url")
        if isinstance(url, str) and url.startswith("https://"):
            self.async_set_xpoe_web_url(uid, url)

    @callback
    def async_set_xpoe_web_url(self, uid: str, url: str) -> None:
        if self.xpoe_web_urls.get(uid) != url:
            self.xpoe_web_urls[uid] = url
            self._update_devices()

    async def _group_states(self) -> dict:
        """The groups' states. Only a Netroni service from before groups has none; any other error is
        raised, so the connection is tried again: taken as "no groups", every group light would stay
        unavailable until its next change (seen once after an XP-Bridge restart)."""
        try:
            return await self.client.call("group/get_state")
        except CommandError as err:
            if err.code == "unknown_command":
                return {}
            raise

    # --- lookups -----------------------------------------------------------

    def group(self, group_id: str) -> dict | None:
        return next((g for g in self.config.get("groups", []) if g["id"] == group_id), None)

    def light(self, light_id: str) -> dict | None:
        return next((l for l in self.config.get("lights", []) if l["id"] == light_id), None)

    def mini(self, uid: str) -> dict | None:
        return next((m for m in self.config.get("minis", []) if m["uid"] == uid), None)

    def device(self, identifier: str) -> dr.DeviceEntry | None:
        """This entry's device for the XP-Master's id or an XP-Mini's uid. Identifiers are unique
        within a config entry only: two XP-Masters can have XP-Minis with the same uid."""
        return next(
            (
                device
                for device in dr.async_entries_for_config_entry(dr.async_get(self.hass), self.entry.entry_id)
                if (DOMAIN, identifier) in device.identifiers
            ),
            None,
        )

    # An X-PoE switch is one of the XP-Master's minis, with a "product" and a "features" list. All of
    # it only from an XP-Master that says the feature "xpoe": any other is treated exactly as before.

    @property
    def has_xpoe(self) -> bool:
        return FEATURE_XPOE in self.features

    def is_xpoe(self, mini: dict | None) -> bool:
        return self.has_xpoe and bool(mini) and mini.get("product") == PRODUCT_X_POE

    @property
    def has_knx_devices(self) -> bool:
        return FEATURE_KNX_DEVICES in self.features

    def is_knx(self, mini: dict | None) -> bool:
        """A KNX actuator (xp-master docs/knx.md): kept as a mini, its channels are lights. Online while
        the XP-Master's KNX connection is up; the KNX page in the panel says why not."""
        return self.has_knx_devices and bool(mini) and mini.get("product") == PRODUCT_KNX

    def mini_can(self, mini: dict | None, feature: str) -> bool:
        """Whether this mini offers a setting or entity. One WITH a "features" list offers only what is
        named there; one WITHOUT (every XP-Mini) does everything."""
        features = mini.get("features") if self.has_xpoe and mini else None
        return features is None or feature in features

    def mini_online(self, uid: str) -> bool:
        mini = self.mini(uid)
        return bool(mini) and mini.get("online", True)

    def mini_lights(self, uid: str) -> list[dict]:
        return [l for l in self.config.get("lights", []) if l["mini_uid"] == uid]

    def expected_unique_ids(self) -> set[str]:
        """Unique ids of every entity the current configuration should have."""
        prefix = f"{self.entity_prefix}_"
        ids = {prefix + light["id"] for light in self.config.get("lights", [])}
        ids.add(f"{self.master_id}_firmware")
        ids.update(f"{prefix}group/{group['id']}" for group in self.config.get("groups", []))
        ids.update(f"{prefix}scene/{scene['id']}" for scene in self.config.get("scenes", []))
        for mini in self.config.get("minis", []):
            if self.mini_can(mini, "identify"):
                ids.update(
                    f"{prefix}{mini['uid']}/{port}/identify" for port in range(1, PORTS_PER_MINI + 1)
                )
            if self.mini_can(mini, "port_identified"):  # no name the XP-Master lists: an XP-Mini only
                ids.add(f"{prefix}{mini['uid']}/port_identified")
            if self.mini_can(mini, "restart"):
                ids.add(f"{prefix}{mini['uid']}/restart")
            if self.mini_can(mini, "firmware_update"):
                ids.add(f"{prefix}{mini['uid']}/firmware")
            ids.add(f"{prefix}{mini['uid']}/connection")
            if self.is_xpoe(mini):  # a switch's lights: what is connected, and the power it takes
                for light in self.mini_lights(mini["uid"]):
                    if self.mini_can(mini, "power"):
                        ids.add(f"{prefix}{light['id']}/power")
                    if self.mini_can(mini, "load"):
                        ids.add(f"{prefix}{light['id']}/load")
        for pack in self.config.get("packs", []):
            ids.update(f"{prefix}{pack['uid']}/input{i['input']}" for i in pack.get("inputs", []))
            ids.add(f"{prefix}{pack['uid']}/firmware")
        if self.link_uid:
            ids.update(f"{prefix}{self.link_uid}/{key}" for key in ("trunk", "trunk_speed", "firmware"))
        return ids

    # --- listeners ---------------------------------------------------------

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.add(listener)
        return lambda: self._listeners.discard(listener)

    @callback
    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()

    # --- events from the Master -------------------------------------------

    @callback
    async def _take_keys(self, rotation: dict | None) -> None:
        """Remote access: the XP-Master's keys being renewed (docs/key-rotation.md in xp-master). The
        next certificate is kept as a second pin and confirmed; met once, it becomes the only one."""
        data = self.entry.data
        if not data.get(CONF_FINGERPRINT):
            return  # the local API: nothing pinned
        current, nxt = data[CONF_FINGERPRINT], data.get(CONF_NEXT_FINGERPRINT)
        served = self.client.served_fingerprint
        if nxt and served == _hex(nxt):  # switched: the next one is now the certificate
            current, nxt = nxt, None
            _LOGGER.info("%s: its renewed certificate is now the one pinned", self.entry.title)
        if rotation is not None and rotation.get("fingerprint"):
            nxt = rotation["fingerprint"]
        elif nxt and served == _hex(current):  # nothing under way any more, and not switched: dropped
            nxt = None
        if (current, nxt) != (data[CONF_FINGERPRINT], data.get(CONF_NEXT_FINGERPRINT)):
            self.hass.config_entries.async_update_entry(
                self.entry, data={**data, CONF_FINGERPRINT: current, CONF_NEXT_FINGERPRINT: nxt})
            self.client.set_fingerprints(current, nxt)
        if rotation is not None and nxt:  # kept: now say so (again on each connection: harmless)
            await self.client.call("remote/confirm_keys", fingerprint=rotation["fingerprint"])

    async def _take_keys_quietly(self, rotation: dict | None) -> None:
        """A change starting (the event). Its end (None) changes nothing here: this connection is still
        on the old certificate; the next one meets the new (hello's _take_keys)."""
        if rotation is None:
            return
        try:
            await self._take_keys(rotation)
        except (CannotConnect, CommandError) as err:  # the next connection's hello tries again
            _LOGGER.warning("%s: could not take its renewed keys yet: %s", self.entry.title, err)

    async def async_send_home(self) -> None:
        """Home Assistant's location and time zone (Settings > System > General) to the XP-Master's
        circadian lighting, while it takes them from Home Assistant (location_from; else an app sets
        them). On every connection (a new or reset XP-Master has none), when they change here, and on a
        configuration change (an app switching it back to Home Assistant's). Only when they differ.
        An XP-Bridge's location always comes from an app."""
        if self.kind != "master" or not self.available:
            return
        home = {"latitude": self.hass.config.latitude, "longitude": self.hass.config.longitude,
                "timezone": self.hass.config.time_zone}
        try:
            status = await self.client.call("circadian/get")
            if status.get("location_from", "home_assistant") != "home_assistant":
                return
            if any(status.get(name) != value for name, value in home.items()):
                await self.client.call("circadian/set", **home)
        except (CannotConnect, CommandError) as err:  # the next connection tries again
            _LOGGER.warning("%s: could not send the home location and time zone: %s", self.entry.title, err)

    def _on_event(self, event: str, data: dict) -> None:
        if event == "key_rotation":
            self.entry.async_create_background_task(self.hass, self._take_keys_quietly(data), "netroni keys")
        elif event == "state_changed":
            self.states[data["light_id"]] = data["state"]
            self._notify()
        elif event == "group_changed":
            self.group_states[data["group_id"]] = data["state"]
            self._notify()
        elif event == "group_removed":
            self.group_states.pop(data["group_id"], None)
            self._notify()
        elif event == "config_changed":
            self.entry.async_create_background_task(
                self.hass, self._refresh_config(), "netroni refresh config"
            )
            self.entry.async_create_background_task(self.hass, self.async_send_home(), "netroni home")
        elif event == "mini_status":
            mini = self.mini(data.get("uid", ""))
            if mini is not None:
                mini["online"] = bool(data.get("online"))
                self.async_update_offline_issues()
                self._notify()
                if mini["online"]:
                    self._xpoe_ask_web_urls()  # a switch that was offline when we connected
            # An XP-Mini new to the configuration arrives with config_changed.
        elif event == "xpoe_found":
            if self.has_xpoe:
                self.xpoe_found = list(data.get("found") or [])
                self._notify()
        elif event == "mini_update_status":
            self.mini_updates[data.get("uid", "")] = data
            self._notify()
        elif event == "update_status":
            release = self.update_status.get("installed")
            self.update_status = data
            if data.get("installed") != release and self.master_device_id:
                dr.async_get(self.hass).async_update_device(self.master_device_id, sw_version=data.get("installed"))
            self._notify()
        elif event == "link_update_status":  # its firmware update; read the version it runs again
            self.link_update = data
            self._notify()
            if data.get("state") in ("done", "failed"):
                self.entry.async_create_background_task(self.hass, self._poll_link(), "netroni xp-link")
        elif event == "pack_update_status":
            self.pack_updates[data.get("uid", "")] = data
            self._notify()
        elif event == "packs_changed":
            old = _structure(self.config)
            self.config["packs"] = data.get("packs", [])
            if _structure(self.config) != old:
                self._apply_structure()
            self.async_update_offline_issues()
            self._update_devices()
            self._notify()
        elif event == "scene_recalled":
            for listener in list(self._scene_listeners.get(data.get("scene_id"), set())):
                listener()
        elif event == "input_event":
            for listener in list(self._input_listeners.get((data.get("uid"), data.get("input")), set())):
                listener(data.get("event", "pressed"))
        elif event in ("remote_paired", "remote_outside"):
            self._notify_remote(event, data)
        elif event == "port_identified":
            from .identify import async_notify_port_identified  # avoid an import cycle

            async_notify_port_identified(self.hass, self, data)
            listeners = self._identify_listeners.get(data.get("uid"), set()) | self._identify_listeners.get(ALL_MINIS, set())
            for listener in list(listeners):
                listener(data)

    @callback
    def _notify_remote(self, event: str, data: dict) -> None:
        """A new pairing, or a paired app's first connection from outside the home: told to the admins,
        so one they don't expect is noticed (security review 2026-11-08)."""
        master = self.master.get("name") or self.product
        name = data.get("name") or "A client"
        if event == "remote_paired":
            title = f"Paired with {master}"
            message = (f"**{name}** was paired with {master} and can now control it. If you don't know it, "
                       "remove it in the Netroni panel → Remote Access.")
        else:
            title = f"{master} used from outside the home"
            message = (f"**{name}** connected to {master} from outside the home for the first time, through the "
                       "Visiolite relay. If you don't expect that, remove it in the Netroni panel → Remote Access, "
                       "or turn off Access from outside the home in the panel's Settings.")
        persistent_notification.async_create(
            self.hass, message, title, f"{DOMAIN}_{event}_{self.master_id}_{data.get('client_id', '')}"
        )

    @callback
    def async_add_identify_listener(
        self, mini_uid: str, listener: Callable[[dict], None]
    ) -> Callable[[], None]:
        listeners = self._identify_listeners.setdefault(mini_uid, set())
        listeners.add(listener)
        return lambda: listeners.discard(listener)

    @callback
    def async_add_input_listener(self, pack_uid: str, number: int, listener: Callable[[str], None]) -> Callable[[], None]:
        """Be told of each press of an X-Pack's input ("pressed", "turned_on", "turned_off")."""
        listeners = self._input_listeners.setdefault((pack_uid, number), set())
        listeners.add(listener)
        return lambda: listeners.discard(listener)

    @callback
    def async_add_scene_listener(self, scene_id: str, listener: Callable[[], None]) -> Callable[[], None]:
        """Be told of each recall of a scene, wherever it came from (Home Assistant, the app, a button)."""
        listeners = self._scene_listeners.setdefault(scene_id, set())
        listeners.add(listener)
        return lambda: listeners.discard(listener)

    def pack(self, uid: str) -> dict | None:
        return next((p for p in self.config.get("packs", []) if p["uid"] == uid), None)

    async def _refresh_config(self) -> None:
        try:
            config = await self.client.call("get_config")
        except (CannotConnect, CommandError) as err:
            _LOGGER.debug("config refresh failed: %s", err)
            return
        changed = _structure(config) != _structure(self.config)
        if changed:
            # New lights need a state before their entities count as available; the Master
            # announces them, this re-read also covers an announcement missed in between.
            try:
                self.states.update(await self.client.call("get_state"))
                self.group_states.update(await self._group_states())
            except (CannotConnect, CommandError) as err:
                _LOGGER.debug("state refresh failed: %s", err)
        old_prefix = self.entity_prefix
        old, self.config = self.config, config
        self.async_migrate_unique_ids(old_prefix)
        for mini in config.get("minis", []):
            if mini.get("firmware_update"):
                self.mini_updates[mini["uid"]] = {"uid": mini["uid"], **mini["firmware_update"]}
        self.master = config.get("master") or self.master
        self._apply_renames(old)
        if changed:
            self._apply_structure()
        self.async_update_offline_issues()
        self._update_devices()
        self._update_hidden()
        self._notify()
        self._xpoe_ask_web_urls()  # a switch just added

    @callback
    def _update_devices(self) -> None:
        """Serial number and firmware follow the unit installed (they change with a replacement)."""
        dev_reg = dr.async_get(self.hass)
        devices = {
            ident[1]: device
            for device in dr.async_entries_for_config_entry(dev_reg, self.entry.entry_id)
            for ident in device.identifiers
            if ident[0] == DOMAIN
        }
        for mini in self.config.get("minis", []):
            device = devices.get(mini["uid"])
            if device is None:
                continue
            serial = mini.get("hardware_uid") or mini["uid"]
            firmware = mini.get("firmware") or device.sw_version
            if device.serial_number != serial or device.sw_version != firmware:
                dev_reg.async_update_device(device.id, serial_number=serial, sw_version=firmware)
            page = self.xpoe_web_urls.get(mini["uid"]) if self.is_xpoe(mini) else None
            if page and device.configuration_url != page:  # "Visit": the switch's own settings page
                dev_reg.async_update_device(device.id, configuration_url=page)
        for pack in self.config.get("packs", []):  # the same for X-Packs; offline: the last one known
            device = devices.get(pack["uid"])
            if device is None:
                continue
            serial = pack.get("hardware_uid") or pack["uid"]
            firmware = pack.get("firmware") or device.sw_version
            # And its name: "X-Pack 4E26" while it is offered as a replacement, its own once answered
            # (a new one keeps the unit's name; bench 2026-11-12). A name given in Home Assistant wins.
            name = pack_name(pack)
            if device.serial_number != serial or device.sw_version != firmware or device.name != name:
                dev_reg.async_update_device(device.id, serial_number=serial, sw_version=firmware, name=name)

    @callback
    def _on_disconnect(self) -> None:
        if self._stopping:
            return
        _LOGGER.warning("lost connection to XP-Master at %s", self.client.url)
        self.available = False
        self._notify()
        if time.monotonic() - self._connected_at >= STABLE_AFTER:
            self._reconnect_delay = 1
        else:  # it did not last: wait longer than last time
            self._reconnect_delay = min(max(self._reconnect_delay, 1) * 2, MAX_RECONNECT_DELAY)
        self.entry.async_create_background_task(
            self.hass, self._reconnect(self._reconnect_delay), "netroni reconnect"
        )

    async def _reconnect(self, delay: float) -> None:
        while not self._stopping:
            await asyncio.sleep(delay * random.uniform(0.8, 1.2))  # not in step with other clients
            try:
                await self._connect_and_sync()
            except AuthFailed as err:
                # Remote access removed on the XP-Master, or another certificate: pair again.
                _LOGGER.warning("XP-Master at %s refused this Home Assistant: %s", self.client.url, err)
                self.entry.async_start_reauth(self.hass)
                return
            except (CannotConnect, CommandError) as err:
                _LOGGER.debug("reconnect failed: %s", err)
                delay = min(delay * 2, MAX_RECONNECT_DELAY)
                self._reconnect_delay = delay
            else:
                _LOGGER.info("reconnected to XP-Master at %s", self.client.url)
                return

    # --- entities follow the configuration ----------------------------------

    @callback
    def async_add_structure_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._structure_listeners.add(listener)
        return lambda: self._structure_listeners.discard(listener)

    @callback
    def _apply_structure(self) -> None:
        """XP-Minis or lights were added or removed: change only the entities concerned.

        No reload of the integration: a reload briefly makes every entity unavailable, which the
        Activity log shows as false "Pressed" / "Event detected" entries.
        """
        self.async_remove_stale()
        self.async_update_offline_issues()
        for listener in list(self._structure_listeners):
            listener()

    @callback
    def async_update_offline_issues(self) -> None:
        """A Repairs issue per offline XP-Mini; it goes away when the XP-Mini is back or removed.
        And one per new XP-Mini that may replace an offline one, until that is answered."""
        issue_reg = ir.async_get(self.hass)
        minis = self.config.get("minis", [])
        switches = {mini["uid"]: mini for mini in minis if self.is_xpoe(mini)}  # theirs are further down
        offline = {mini["uid"]: mini for mini in minis if not mini.get("online", True) and mini["uid"] not in switches
                   and not self.is_knx(mini)}  # a KNX actuator is offline with the KNX connection: no issue of its own
        candidates = {m["uid"]: m for m in minis if m.get("replace_candidate") and m.get("online", True)} if offline else {}
        packs = self.config.get("packs", [])
        packs_offline = {p["uid"]: p for p in packs if not p.get("online", True)}
        pack_candidates = ({p["uid"]: p for p in packs if p.get("replace_candidate") and p.get("online", True)}
                           if packs_offline else {})
        # Until each button is set up again, or "Got it"; while it may be a replacement, that question comes first.
        packs_cleared = {p["uid"]: p for p in packs if p.get("cleared") and p["uid"] not in pack_candidates}
        # An X-PoE switch: what someone must do about it (its "problem"), or just that it is offline.
        xpoe_issues: dict[str, tuple[str, dict]] = {}
        for uid, mini in switches.items():
            problem = (mini.get("xpoe") or {}).get("problem")
            kind = problem if problem in XPOE_ISSUE_KINDS else None if mini.get("online", True) else "offline"
            if kind:
                xpoe_issues[f"{XPOE_ISSUE}{kind}_{uid}"] = (kind, mini)
        for domain, issue_id in list(issue_reg.issues):
            if domain != DOMAIN:
                continue
            if issue_id.startswith(XPOE_ISSUE) and issue_id not in xpoe_issues:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
            if issue_id.startswith(OFFLINE_ISSUE) and issue_id.removeprefix(OFFLINE_ISSUE) not in offline:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
            if issue_id.startswith(REPLACE_ISSUE) and issue_id.removeprefix(REPLACE_ISSUE) not in candidates:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
            if issue_id.startswith(PACK_OFFLINE_ISSUE) and issue_id.removeprefix(PACK_OFFLINE_ISSUE) not in packs_offline:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
            if issue_id.startswith(PACK_REPLACE_ISSUE) and issue_id.removeprefix(PACK_REPLACE_ISSUE) not in pack_candidates:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
            if issue_id.startswith(PACK_CLEARED_ISSUE) and issue_id.removeprefix(PACK_CLEARED_ISSUE) not in packs_cleared:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
        for uid, mini in candidates.items():
            ir.async_create_issue(
                self.hass,
                DOMAIN,
                REPLACE_ISSUE + uid,
                is_fixable=True,
                is_persistent=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key="mini_replacement",
                translation_placeholders={"name": mini["name"], "uid": uid},
                data={"entry_id": self.entry.entry_id, "uid": uid, "kind": "replace"},
            )
        for uid, mini in offline.items():
            ir.async_create_issue(
                self.hass,
                DOMAIN,
                OFFLINE_ISSUE + uid,
                is_fixable=True,
                is_persistent=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key="mini_offline",
                translation_placeholders={"name": mini["name"], "uid": uid},
                data={"entry_id": self.entry.entry_id, "uid": uid},
            )
        for issue_id, (kind, mini) in xpoe_issues.items():
            ir.async_create_issue(
                self.hass,
                DOMAIN,
                issue_id,
                is_fixable=kind != "address",  # another switch at its address: nothing to confirm here
                is_persistent=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key=f"xpoe_{kind}",
                translation_placeholders={"name": mini["name"], "host": (mini.get("xpoe") or {}).get("host") or mini["uid"]},
                data={"entry_id": self.entry.entry_id, "uid": mini["uid"], "kind": f"xpoe_{kind}"},
            )
        for uid, pack in pack_candidates.items():
            ir.async_create_issue(
                self.hass, DOMAIN, PACK_REPLACE_ISSUE + uid, is_fixable=True, is_persistent=False,
                severity=ir.IssueSeverity.WARNING, translation_key="pack_replacement",
                translation_placeholders={"name": pack_name(pack), "uid": pack.get("hardware_uid") or uid},
                data={"entry_id": self.entry.entry_id, "uid": uid, "kind": "pack_replace"},
            )
        for uid, pack in packs_cleared.items():
            ir.async_create_issue(
                self.hass, DOMAIN, PACK_CLEARED_ISSUE + uid, is_fixable=True, is_persistent=False,
                severity=ir.IssueSeverity.WARNING, translation_key="pack_cleared",
                translation_placeholders={"name": pack_name(pack)},
                data={"entry_id": self.entry.entry_id, "uid": uid, "kind": "pack_cleared"},
            )
        for uid, pack in packs_offline.items():
            ir.async_create_issue(
                self.hass, DOMAIN, PACK_OFFLINE_ISSUE + uid, is_fixable=True, is_persistent=False,
                severity=ir.IssueSeverity.WARNING, translation_key="pack_offline",
                translation_placeholders={"name": pack_name(pack), "uid": pack.get("hardware_uid") or uid},
                data={"entry_id": self.entry.entry_id, "uid": uid, "kind": "pack_remove"},
            )

    @callback
    def async_migrate_unique_ids(self, old_prefix: str | None = None) -> None:
        """Entities of this entry still on the XP-Master's id ("XPM-E177_<light>"), once it has an
        installation, or on another installation (the XP-Bridge set up afresh took another one):
        onto the installation's ("<installation>_<light>"), keeping their entity ids, names and
        areas, so automations go on working."""
        prefix = self.entity_prefix
        olds = [f"{p}_" for p in {self.master_id, old_prefix} if p and p != prefix]
        if not olds:
            return
        ent_reg = er.async_get(self.hass)
        for reg_entry in er.async_entries_for_config_entry(ent_reg, self.entry.entry_id):
            old = next((o for o in olds if reg_entry.unique_id.startswith(o)), None)
            rest = reg_entry.unique_id.removeprefix(old) if old else ""
            if not rest or rest == "firmware":
                continue
            new = f"{prefix}_{rest}"
            if ent_reg.async_get_entity_id(reg_entry.domain, DOMAIN, new) is None:
                ent_reg.async_update_entity(reg_entry.entity_id, new_unique_id=new)
                _LOGGER.debug("%s: unique id %s -> %s", reg_entry.entity_id, reg_entry.unique_id, new)

    @callback
    def async_remove_stale(self) -> None:
        """Remove entities and XP-Mini devices that the configuration no longer has."""
        if self.restore_offered:
            return
        ent_reg = er.async_get(self.hass)
        expected = self.expected_unique_ids()
        for reg_entry in er.async_entries_for_config_entry(ent_reg, self.entry.entry_id):
            if reg_entry.unique_id not in expected:
                ent_reg.async_remove(reg_entry.entity_id)
        dev_reg = dr.async_get(self.hass)
        known = ({self.master_id} | {mini["uid"] for mini in self.config.get("minis", [])}
                 | {pack["uid"] for pack in self.config.get("packs", [])}
                 | ({self.link_uid} if self.link_uid else set()))
        for device in dr.async_entries_for_config_entry(dev_reg, self.entry.entry_id):
            uids = {ident[1] for ident in device.identifiers if ident[0] == DOMAIN}
            if uids and not uids & known:
                if len(device.config_entries) > 1:
                    # An X-PoE switch that another integration knows too (by its MAC): only ours goes.
                    dev_reg.async_update_device(device.id, remove_config_entry_id=self.entry.entry_id)
                else:
                    dev_reg.async_remove_device(device.id)


def _structure(config: dict) -> tuple:
    """What decides which entities exist: the XP-Minis, the lights their ports produce, groups, scenes."""
    return (
        tuple(sorted(m["uid"] for m in config.get("minis", []))),
        tuple(sorted(l["id"] for l in config.get("lights", []))),
        tuple(sorted(g["id"] for g in config.get("groups", []))),
        tuple(sorted(sc["id"] for sc in config.get("scenes", []))),
        tuple(sorted((p["uid"], len(p.get("inputs", []))) for p in config.get("packs", []))),
    )
