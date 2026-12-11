"""Base entity: one device per XP-Mini, linked to the XP-Master device."""
from __future__ import annotations

from collections.abc import Callable
from urllib.parse import quote

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import callback
from homeassistant.helpers.device_registry import CONNECTION_NETWORK_MAC, DeviceInfo, format_mac
from homeassistant.helpers.entity import Entity
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, KNX_MODEL, LINK_MODEL, MANUFACTURER, XPOE_MANUFACTURER, XPOE_MODEL
from .hub import NetroniHub, uid_text
from .panel import PANEL_URL_PATH


class NetroniEntity(Entity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, hub: NetroniHub, mini_uid: str, key: str) -> None:
        self.hub = hub
        self.mini_uid = mini_uid
        self._attr_unique_id = f"{hub.entity_prefix}_{key}"
        mini = hub.mini(mini_uid) or {}
        if hub.is_xpoe(mini):
            self._attr_device_info = xpoe_device_info(hub, mini)
            return
        if hub.is_knx(mini):  # on KNX, reached through the XP-Master's KNX connection
            self._attr_device_info = DeviceInfo(
                identifiers={(DOMAIN, mini_uid)},
                manufacturer="KNX",
                model=KNX_MODEL,
                name=mini.get("name") or KNX_MODEL,
                configuration_url=f"homeassistant://{PANEL_URL_PATH}?mini={quote(mini_uid)}",
                via_device_id=hub.master_device_id,
            )
            return
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, mini_uid)},
            manufacturer=MANUFACTURER,
            model="XP-Mini",
            name=mini.get("name") or f"XP-Mini {mini_uid}",
            serial_number=mini.get("hardware_uid") or mini_uid,
            # "Configure" on the device page: this XP-Mini in the Netroni panel (restart, reset, ...)
            configuration_url=f"homeassistant://{PANEL_URL_PATH}?mini={quote(mini_uid)}",
            sw_version=mini.get("firmware"),
            via_device_id=hub.master_device_id,
        )

    @property
    def available(self) -> bool:
        """Unavailable while the Master is unreachable or this XP-Mini is offline."""
        return self.hub.available and self.hub.mini_online(self.mini_uid)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.hub.async_add_listener(self.async_write_ha_state))


class NetroniLinkEntity(Entity):
    """An entity of the XP-Link behind the XP-Master: its device is the XP-Link (by its chip id), under
    the XP-Master. The firmware it runs is the device's version (hub._set_link keeps it current)."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, hub: NetroniHub, link_uid: str, key: str) -> None:
        self.hub = hub
        self.link_uid = link_uid
        self._attr_unique_id = f"{hub.entity_prefix}_{link_uid}/{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, link_uid)},
            manufacturer=MANUFACTURER,
            model=LINK_MODEL,
            name=LINK_MODEL,
            serial_number=uid_text(link_uid),  # written as the other devices' ids
            sw_version=hub.link.get("firmware") if hub.link.get("chip_id") == link_uid else None,
            configuration_url=f"homeassistant://{PANEL_URL_PATH}",
            via_device_id=hub.master_device_id,
        )

    @property
    def available(self) -> bool:
        return self.hub.available and self.hub.link_uid == self.link_uid

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.hub.async_add_listener(self.async_write_ha_state))


def xpoe_device_info(hub: NetroniHub, mini: dict) -> DeviceInfo:
    """An X-PoE switch's device: Amatis' product, reached through the XP-Master. Its MAC is a
    connection, so Home Assistant knows it as the same device another integration sees on the network.
    Its link ("Visit") is the switch's own settings page once the hub has read it (xpoe/ports' web_url,
    hub.xpoe_web_urls; hub._update_devices sets it then), the Netroni panel until then."""
    xpoe = mini.get("xpoe") or {}
    info = DeviceInfo(
        identifiers={(DOMAIN, mini["uid"])},
        manufacturer=XPOE_MANUFACTURER,
        model=XPOE_MODEL,
        name=mini.get("name") or XPOE_MODEL,
        serial_number=mini.get("hardware_uid") or mini["uid"],  # as hub._update_devices keeps it
        configuration_url=hub.xpoe_web_urls.get(mini["uid"])
        or f"homeassistant://{PANEL_URL_PATH}?mini={quote(mini['uid'])}",
        sw_version=xpoe.get("firmware") or mini.get("firmware"),
        via_device_id=hub.master_device_id,
    )
    if xpoe.get("model"):
        info["model_id"] = xpoe["model"]
    mac = xpoe.get("mac") or ""
    if len(mac) == 12:
        info["connections"] = {(CONNECTION_NETWORK_MAC, format_mac(mac))}
    return info


@callback
def async_track(
    entry: ConfigEntry,
    hub: NetroniHub,
    async_add_entities: AddConfigEntryEntitiesCallback,
    build: Callable[[dict], dict[str, Callable[[], Entity]]],
) -> None:
    """Add a platform's entities now, and those of new lights / XP-Minis as they appear.

    build(config) returns {key: factory} for every entity the configuration should have; only
    keys not added before are created. Removed ones are deleted by the hub (async_remove_stale).
    """
    added: set[str] = set()

    @callback
    def sync() -> None:
        wanted = build(hub.config)
        added.intersection_update(wanted)  # forget removed ones, so they can come back
        new = [factory() for key, factory in wanted.items() if key not in added]
        added.update(wanted)
        if new:
            async_add_entities(new)

    sync()
    entry.async_on_unload(hub.async_add_structure_listener(sync))
