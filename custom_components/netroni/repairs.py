"""Repairs: an offline XP-Mini (the fix removes it from the XP-Master when it was taken away), and a
new XP-Mini found while another is offline (the fix makes it that one's replacement, or confirms it
is a new XP-Mini). The same two for X-Packs (xp-master docs/x-packs.md)."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components.repairs import RepairsFlow
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.selector import (
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .backup import RESTORE_ISSUE, async_read_backup
from .client import NetroniError, async_entry_token, client_for_entry, user_message
from .hub import pack_name
from .const import DOMAIN
from .replace import async_replace, replace_summary

EXTRA = "extra"  # the answer "it is a new XP-Mini", not a replacement


async def async_create_fix_flow(hass: HomeAssistant, issue_id: str, data: dict[str, Any] | None) -> RepairsFlow:
    if (data or {}).get("kind") == "replace":
        return ReplacementFlow(data or {})
    if (data or {}).get("kind") == "restore":
        return RestoreFlow(data or {})
    if (data or {}).get("kind") == "pack_replace":
        return PackReplacementFlow(data or {})
    if (data or {}).get("kind") == "pack_remove":
        return RemoveOfflinePackFlow(data or {})
    if (data or {}).get("kind") == "link_forget":
        return ForgetLinkFlow(data or {})
    if (data or {}).get("kind") == "pack_cleared":
        return PackClearedFlow(data or {})
    if (data or {}).get("kind") == "xpoe_certificate":
        return XpoeTrustFlow(data or {})
    if (data or {}).get("kind") == "xpoe_login":
        return XpoeLoginFlow(data or {})
    # "xpoe_offline": as an offline XP-Mini, with its own texts (the issue's translation key)
    return RemoveOfflineMiniFlow(data or {})


class RestoreFlow(RepairsFlow):
    """Restore the XP-Master's settings saved in Home Assistant's backup (backup.py)."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        if entry is None:
            return self.async_abort(reason="resolved")
        backup = await async_read_backup(self.hass, entry.unique_id)
        if backup is None:
            return self.async_abort(reason="resolved")
        if user_input is None:
            return self.async_show_form(step_id="confirm", data_schema=vol.Schema({}))
        # Straight to the service on this machine: the entry may not be set up (another id).
        client = client_for_entry(self.hass, entry.data, token=await async_entry_token(self.hass, entry.data))
        try:
            await client.connect()
            await client.call("backup/restore", backup=backup)
        except NetroniError as err:
            return self.async_abort(reason="restore_failed", description_placeholders={"error": user_message(err)})
        finally:
            await client.close()
        ir.async_delete_issue(self.hass, DOMAIN, RESTORE_ISSUE + self._entry_id)
        # The service restarts with the restored settings; set the entry up again after it.
        entry_id = self._entry_id

        @callback
        def reload(_now) -> None:
            self.hass.config_entries.async_schedule_reload(entry_id)

        async_call_later(self.hass, 10, reload)
        return self.async_create_entry(data={})


class ReplacementFlow(RepairsFlow):
    """Is the new XP-Mini replacing one that is offline? Pick it, or say it is an extra one."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")
        self._uid = data.get("uid", "")
        self._old = ""

    def _hub(self):
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        return entry.runtime_data if entry is not None and entry.state is ConfigEntryState.LOADED else None

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        # Home Assistant opens a repair flow with the issue as user_input: not an answer yet.
        return await self.async_step_choose()

    async def async_step_choose(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        new = hub.mini(self._uid)
        # one that is itself a candidate (offline before it was answered) is not one to replace
        offline = [m for m in hub.config.get("minis", []) if not m.get("online", True) and not m.get("replace_candidate")]
        if new is None or not new.get("replace_candidate") or not offline:
            return self.async_abort(reason="resolved")
        if user_input is not None:
            if user_input["replaces"] == EXTRA:
                try:
                    await hub.client.call("mini/confirm_new", uid=self._uid)
                except NetroniError as err:
                    return self.async_abort(reason="replace_failed", description_placeholders={"error": user_message(err)})
                return self.async_create_entry(data={})
            self._old = user_input["replaces"]
            return await self.async_step_confirm()
        options = [SelectOptionDict(value=m["uid"], label=f"It replaces {m['name']} ({m['uid']}), offline") for m in offline]
        options.append(SelectOptionDict(value=EXTRA, label="No, it is a new XP-Mini"))
        schema = vol.Schema(
            {vol.Required("replaces"): SelectSelector(SelectSelectorConfig(options=options, mode=SelectSelectorMode.LIST))}
        )
        return self.async_show_form(
            step_id="choose", data_schema=schema, description_placeholders={"name": new["name"], "uid": self._uid}
        )

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        old, new = hub.mini(self._old), hub.mini(self._uid)
        if old is None or new is None or old.get("online", True) or not new.get("online", True):
            return self.async_abort(reason="resolved")
        if user_input is not None:
            try:
                await async_replace(hub, self._old, self._uid)
            except NetroniError as err:
                return self.async_abort(reason="replace_failed", description_placeholders={"error": user_message(err)})
            return self.async_create_entry(data={})
        return self.async_show_form(
            step_id="confirm", data_schema=vol.Schema({}), description_placeholders=replace_summary(hub, old, new)
        )


class RemoveOfflineMiniFlow(RepairsFlow):
    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")
        self._uid = data.get("uid", "")

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        if entry is None or entry.state is not ConfigEntryState.LOADED:
            return self.async_abort(reason="not_loaded")
        hub = entry.runtime_data
        mini = hub.mini(self._uid)
        if mini is None or mini.get("online", True):
            return self.async_abort(reason="resolved")  # removed or back meanwhile
        if user_input is not None:
            try:
                await hub.client.call("mini/remove", uid=self._uid)
            except NetroniError as err:
                return self.async_abort(reason="remove_failed", description_placeholders={"error": user_message(err)})
            return self.async_create_entry(data={})
        return self.async_show_form(
            step_id="confirm",
            data_schema=vol.Schema({}),
            description_placeholders={"name": mini["name"], "uid": self._uid},
        )


class _PackFlow(RepairsFlow):
    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")
        self._uid = data.get("uid", "")

    def _hub(self):
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        return entry.runtime_data if entry is not None and entry.state is ConfigEntryState.LOADED else None


class PackReplacementFlow(_PackFlow):
    """Is the new X-Pack replacing one that is offline? Pick it, or say it is an extra one."""

    def __init__(self, data: dict[str, Any]) -> None:
        super().__init__(data)
        self._old = ""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_choose()

    async def async_step_choose(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        new = hub.pack(self._uid)
        offline = [p for p in hub.config.get("packs", []) if not p.get("online", True) and not p.get("replace_candidate")]
        if new is None or not new.get("replace_candidate") or not offline:
            return self.async_abort(reason="resolved")
        if user_input is not None:
            if user_input["replaces"] == EXTRA:
                try:
                    await hub.client.call("pack/confirm_new", uid=self._uid)
                except NetroniError as err:
                    return self.async_abort(reason="replace_failed", description_placeholders={"error": user_message(err)})
                return self.async_create_entry(data={})
            self._old = user_input["replaces"]
            return await self.async_step_confirm()
        options = [SelectOptionDict(value=p["uid"], label=f"It replaces {pack_name(p)} ({p.get('hardware_uid') or p['uid']}), offline")
                   for p in offline]
        options.append(SelectOptionDict(value=EXTRA, label="No, it is a new X-Pack"))
        schema = vol.Schema(
            {vol.Required("replaces"): SelectSelector(SelectSelectorConfig(options=options, mode=SelectSelectorMode.LIST))}
        )
        return self.async_show_form(step_id="choose", data_schema=schema, description_placeholders={
            "name": pack_name(new), "uid": new.get("hardware_uid") or self._uid})

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        old, new = hub.pack(self._old), hub.pack(self._uid)
        if old is None or new is None or old.get("online", True) or not new.get("online", True):
            return self.async_abort(reason="resolved")
        if user_input is not None:
            try:
                result = await hub.client.call("pack/replace", old=self._old, new=self._uid)
            except NetroniError as err:
                return self.async_abort(reason="replace_failed", description_placeholders={"error": user_message(err)})
            differ = (result or {}).get("differ") or []
            if differ:  # replaced, but read back these inputs are not as written
                return self.async_abort(reason="replaced_differ", description_placeholders={
                    "new": pack_name(new), "inputs": ", ".join(str(n) for n in differ)})
            return self.async_create_entry(data={})
        return self.async_show_form(step_id="confirm", data_schema=vol.Schema({}), description_placeholders={
            "old": pack_name(old), "old_uid": old.get("hardware_uid") or old["uid"],
            "new": pack_name(new), "new_uid": new.get("hardware_uid") or new["uid"],
            "inputs": str(len(old.get("inputs", [])))})


class RemoveOfflinePackFlow(_PackFlow):
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        pack = hub.pack(self._uid)
        if pack is None or pack.get("online", True):
            return self.async_abort(reason="resolved")  # removed or back meanwhile
        if user_input is not None:
            try:
                await hub.client.call("pack/remove", uid=self._uid)
            except NetroniError as err:
                return self.async_abort(reason="remove_failed", description_placeholders={"error": user_message(err)})
            return self.async_create_entry(data={})
        return self.async_show_form(step_id="confirm", data_schema=vol.Schema({}), description_placeholders={
            "name": pack_name(pack), "uid": pack.get("hardware_uid") or self._uid})


class _XpoeFlow(RepairsFlow):
    """An X-PoE switch that is offline for a reason someone must act on (its "problem")."""

    problem = ""

    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")
        self._uid = data.get("uid", "")

    def _hub(self):
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        return entry.runtime_data if entry is not None and entry.state is ConfigEntryState.LOADED else None

    def _switch(self, hub) -> dict | None:
        """The switch while it still has this problem; None: solved meanwhile, or removed."""
        mini = hub.mini(self._uid)
        return mini if mini is not None and (mini.get("xpoe") or {}).get("problem") == self.problem else None

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()


class XpoeTrustFlow(_XpoeFlow):
    """The switch shows another certificate than the one the XP-Master knows: trust the new one."""

    problem = "certificate"

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        mini = self._switch(hub)
        if mini is None:
            return self.async_abort(reason="resolved")
        if user_input is not None:
            try:
                await hub.client.call("mini/xpoe_trust", uid=self._uid)
            except NetroniError as err:
                return self.async_abort(reason="trust_failed", description_placeholders={"error": user_message(err)})
            return self.async_create_entry(data={})
        return self.async_show_form(
            step_id="confirm", data_schema=vol.Schema({}), description_placeholders={"name": mini["name"]}
        )


class XpoeLoginFlow(_XpoeFlow):
    """The switch's login was changed: enter the new one. It goes to the XP-Master in the one command
    and is kept nowhere here; the form comes back empty when the switch refuses it."""

    problem = "login"

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        mini = self._switch(hub)
        if mini is None:
            return self.async_abort(reason="resolved")
        errors: dict[str, str] = {}
        placeholders = {"name": mini["name"], "error": ""}
        if user_input is not None:
            login = {key: user_input[key] for key in ("username", "password") if user_input.get(key)}
            try:
                await hub.client.call("mini/xpoe_login", uid=self._uid, **login)
            except NetroniError as err:
                errors["base"] = "login_failed"
                placeholders["error"] = user_message(err)
            else:
                return self.async_create_entry(data={})
        schema = vol.Schema(
            {
                vol.Optional("username"): TextSelector(TextSelectorConfig(autocomplete="off")),
                vol.Optional("password"): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD, autocomplete="off")),
            }
        )
        return self.async_show_form(
            step_id="confirm", data_schema=schema, errors=errors, description_placeholders=placeholders
        )


class PackClearedFlow(_PackFlow):
    """It was set up somewhere else, so its buttons were cleared: "Got it" ends the notice. It also goes by
    itself once every cleared button is set up again."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        hub = self._hub()
        if hub is None:
            return self.async_abort(reason="not_loaded")
        pack = hub.pack(self._uid)
        if pack is None or not pack.get("cleared"):
            return self.async_abort(reason="resolved")  # set up again, or removed, meanwhile
        if user_input is not None:
            try:
                await hub.client.call("pack/dismiss_cleared", uid=self._uid)
            except NetroniError as err:
                return self.async_abort(reason="dismiss_failed", description_placeholders={"error": user_message(err)})
            return self.async_create_entry(data={})
        return self.async_show_form(step_id="confirm", data_schema=vol.Schema({}),
                                    description_placeholders={"name": pack_name(pack)})


class ForgetLinkFlow(RepairsFlow):
    """The XP-Link no longer answers: if it was taken away on purpose, forget it here (its device and
    entities), and on the XP-Master, so the apps no longer show it either."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._entry_id = data.get("entry_id", "")
        self._uid = data.get("uid", "")

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        if entry is None or entry.state is not ConfigEntryState.LOADED:
            return self.async_abort(reason="not_loaded")
        hub = entry.runtime_data
        if hub.link_uid != self._uid or hub.link_connected:
            return self.async_abort(reason="resolved")
        if user_input is None:
            return self.async_show_form(step_id="confirm", data_schema=vol.Schema({}))
        try:
            await hub.async_forget_link_everywhere()
        except NetroniError as err:
            return self.async_abort(reason="forget_failed", description_placeholders={"error": user_message(err)})
        return self.async_create_entry(data={})
