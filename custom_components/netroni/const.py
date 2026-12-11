"""Constants for the Netroni XP-Master integration."""

DOMAIN = "netroni"
DEFAULT_PORT = 8765
REMOTE_PORT = 8766  # remote access: a Home Assistant elsewhere on the LAN, paired (wss://)
CONF_FINGERPRINT = "fingerprint"  # remote access: the XP-Master's certificate, pinned at pairing
CONF_NEXT_FINGERPRINT = "next_fingerprint"  # its next one while its keys are renewed, accepted too
CONF_TOKEN = "token"  # remote access: this Home Assistant's own token, from the pairing
MANUFACTURER = "Visiolite"
# An Amatis X-PoE switch: the XP-Master shows it as one of its XP-Minis (xp-master docs/x-poe.md).
FEATURE_XPOE = "xpoe"  # in hello's features: this XP-Master knows X-PoE switches
PRODUCT_X_POE = 32769  # a mini's "product" (0x8001); an XP-Mini has none
XPOE_MANUFACTURER = "Amatis"
XPOE_MODEL = "X-PoE"
FEATURE_KNX_DEVICES = "knx_devices"  # in hello's features: this XP-Master drives KNX actuators
PRODUCT_KNX = 32770  # a KNX actuator's "product" (0x8002): its channels are lights, sent over KNX
KNX_MODEL = "KNX actuator"
API_VERSION = 3  # Netroni service API this integration speaks
# The Netroni service's API token, mounted into the Home Assistant container on an XP-Master
TOKEN_FILE = "/run/netroni/api-token"

PORTS_PER_MINI = 8  # Port 1..8, each with an A and a B output
LINK_MODEL = "XP-Link"  # the XP-Link behind an XP-Master (its trunk): a device of its own
LINK_POLL_SECONDS = 15  # link/get: the service sends no event when the XP-Link or its trunk changes

KELVIN_WARM = 2200
KELVIN_COOL = 5000

SIGNAL_HUBS_CHANGED = "netroni_hubs_changed"  # an XP-Master was set up or unloaded (panel)

SERVICE_PAIR = "pair_port"
SERVICE_UNPAIR = "unpair_port"
ATTR_PORT = "port"
