"""Diagnostic sensors for the lights of an X-PoE switch: the power a light takes, and what the switch
finds connected to it (its load).

The switch measures both per channel; the XP-Master reports them in the light's state (`power_w`,
`load`: xp-master docs/x-poe.md 3.3), read from the switch every 15 seconds. A tunable-white light is
one light: the power of its two channels together, and the first load of the two that is not right.
An XP-Mini reports neither, so an installation without a switch has no sensor here.

The XP-Link behind the XP-Master has two: its trunk's state and the speed it runs at (link/get, read
every 15 seconds by the hub).
"""
from __future__ import annotations

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import EntityCategory, UnitOfDataRate, UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import NetroniConfigEntry
from .entity import NetroniEntity, NetroniLinkEntity, async_track
from .hub import NetroniHub


async def async_setup_entry(
    hass: HomeAssistant,
    entry: NetroniConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    hub = entry.runtime_data

    def build(config: dict) -> dict:
        wanted = {}
        for light in config.get("lights", []):
            mini = hub.mini(light["mini_uid"])
            if not hub.is_xpoe(mini):
                continue
            if hub.mini_can(mini, "power"):
                wanted[f"{light['id']}/power"] = lambda light=light: LightPower(hub, light)
            if hub.mini_can(mini, "load"):
                wanted[f"{light['id']}/load"] = lambda light=light: LightLoad(hub, light)
        if hub.link_uid:  # the XP-Link (hub._set_link adds it when one connects)
            uid = hub.link_uid
            wanted[f"{uid}/trunk"] = lambda uid=uid: LinkTrunk(hub, uid)
            wanted[f"{uid}/trunk_speed"] = lambda uid=uid: LinkTrunkSpeed(hub, uid)
        return wanted

    async_track(entry, hub, async_add_entities, build)


class _LightReading(NetroniEntity, SensorEntity):
    """One of the two readings of a switch's light. Named by its port ("Port 3A power"): the light's own
    name can change, and the port is what an installer looks for."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _state_key = ""

    def __init__(self, hub: NetroniHub, light: dict) -> None:
        super().__init__(hub, light["mini_uid"], f"{light['id']}/{self._state_key.removesuffix('_w')}")
        self.light_id = light["id"]
        self._attr_translation_placeholders = {"port": light["key"].removeprefix("port").upper()}  # "3A", "3T"

    @property
    def _reading(self):
        return self.hub.states.get(self.light_id, {}).get(self._state_key)

    @property
    def available(self) -> bool:
        # Nothing to show until the switch has been read (the XP-Master then adds the two keys).
        return super().available and self._reading is not None


class LightPower(_LightReading):
    _attr_translation_key = "port_power"
    _attr_device_class = SensorDeviceClass.POWER
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfPower.WATT
    _attr_suggested_display_precision = 1
    _state_key = "power_w"

    @property
    def native_value(self) -> float | None:
        value = self._reading
        return float(value) if isinstance(value, (int, float)) else None


class LightLoad(_LightReading):
    """What the switch finds on the light's output: "none" (nothing connected), "ok", or the switch's
    own word in lower case, such as "too_high". The words we know have a text in translations/; a new
    one is shown as the switch says it."""

    _attr_translation_key = "port_load"
    _attr_icon = "mdi:led-strip-variant"
    _state_key = "load"

    @property
    def native_value(self) -> str | None:
        value = self._reading
        return str(value) if value is not None else None


TRUNK_STATES = ["normal", "changing", "up"]  # the bridge's (netroni bridge.TRUNK_STATES)


class LinkTrunk(NetroniLinkEntity, SensorEntity):
    """The trunk between the XP-Master and the XP-Link: "up", "changing" (agreeing on a speed) or
    "normal" (not running: the BRIDGE is on plain Visio-Link)."""

    _attr_translation_key = "trunk"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = TRUNK_STATES
    _attr_icon = "mdi:transit-connection-variant"

    def __init__(self, hub: NetroniHub, link_uid: str) -> None:
        super().__init__(hub, link_uid, "trunk")

    @property
    def native_value(self) -> str | None:
        state = (self.hub.link.get("trunk") or {}).get("state")
        return state if state in TRUNK_STATES else None


class LinkTrunkSpeed(NetroniLinkEntity, SensorEntity):
    """The speed the trunk runs at, while it is up; unknown while it is not."""

    _attr_translation_key = "trunk_speed"
    _attr_device_class = SensorDeviceClass.DATA_RATE
    _attr_native_unit_of_measurement = UnitOfDataRate.BITS_PER_SECOND
    _attr_suggested_unit_of_measurement = UnitOfDataRate.MEGABITS_PER_SECOND
    _attr_icon = "mdi:speedometer"

    def __init__(self, hub: NetroniHub, link_uid: str) -> None:
        super().__init__(hub, link_uid, "trunk_speed")

    @property
    def available(self) -> bool:
        return super().available and self.hub.link_connected

    @property
    def native_value(self) -> int | None:
        trunk = self.hub.link.get("trunk") or {}
        speed = trunk.get("speed")
        return speed if trunk.get("state") == "up" and isinstance(speed, int) and speed > 0 else None
