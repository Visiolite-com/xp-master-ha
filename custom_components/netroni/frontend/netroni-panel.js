// Netroni sidebar panel: installation overview, groups, commissioning and the DMX monitor.
//
// A plain web component (no build step). Home Assistant sets `hass` and `narrow`; the structure
// comes from the integration's "netroni/subscribe" WebSocket subscription and live light states
// from hass.states. Everyone can look and use Identify; changes need an administrator (the
// WebSocket commands enforce it, the panel only hides the controls).

// The Netroni icons (logo, XP-Mini). Also loaded on every page by the integration, for the sidebar;
// imported here too, so the panel has them even when the browser still runs a start page cached
// from before the integration was installed.
import "./netroni-icons.js";
// The circadian profile editor (the Circadian tab), stamped as this file is (panel.py).
import(`./netroni-circadian.js?v=${new URL(import.meta.url).searchParams.get("v") || ""}`);

const HIGHLIGHT_MS = 60_000; // how long a port that identified itself stays highlighted
const MATTER_POLL_S = 10;
const ARTNET_POLL_S = 3; // the Settings tab: what Art-Net, sACN and MQTT are doing
const UNIVERSES = { artnet: [0, 32767], sacn: [1, 63999] };
/** The other protocol has the universe: one source at a time across Art-Net and sACN. */
const heldBy = (held, waiting) =>
  `${held.protocol === "sacn" ? "sACN" : "Art-Net"} from <b>${esc(held.source)}</b> has the universe; ${waiting} waits until it stops.`;
// A scene's start and end transitions (the apps' ramps, viewBox 0 0 24 24, filled)
const RAMP_UP = "M2 17H7.4L15.4 5H22V7.4H16.6L8.6 19.4H2Z";
const RAMP_DOWN = "M2 5H8.6L16.6 17H22V19.4H15.4L7.4 7.4H2Z";
// Circadian lighting: the apps' icon (Material "wb_twilight"), as one path
const SUN_PATH = "M11 4h2v3h-2zM2 18h20v2H2zM5 16h14c0-3.87-3.13-7-7-7S5 12.13 5 16zM16.96 8.66l2.12-2.12 1.41 1.41-2.12 2.13zM3.54 7.92l1.42-1.41 2.12 2.12-1.42 1.42z";
// assets/x-poe.svg: the X-PoE switch, the user's drawing as it is (v2, 2026-11-29): its light lime green tile, the dark
// drawing on it. Drawn here and not through the icon set, so it never depends on a cached netroni-icons.js.
const X_POE =
  "M650.5,321.8c0.5,3.8,0.2,7.5-0.9,11.1l-14.8,46.5c-16.6,51.2-33.3,102.1-50.1,153.3 c-2.3,7.3-11.1,13.6-18.8,13." +
  "6c-96.9,0-194.1,0-291,0c-73.3,0-146.5-0.2-219.5-0.4c-1.6,0-3.9-0.7-5.2-1.6 c-5.9-3.9-10.2-8.9-10-16.6c0-0.4,0-" +
  "0.9,0-1.3c-7.3-56.2-14.7-112.1-22-168.3c-0.2-2.1,0-4.5,0.9-6.4c8.8-20.9,17.5-41.7,26.5-62.4 c15.6-36.5,31.3-73" +
  ",46.7-109.5c2.1-5,5-8.9,10-11.3c3.8-1.8,7.2-3.9,11.8-3.9c164.2,0.2,328.4,0.2,492.6,0c8.4,0,16.1,0.7,22.4,7 l0." +
  "2,0.2c3.9,1.6,5.2,5,5.5,9.1c2.1,24,4.5,47.8,6.4,71.7L650.5,321.8z M34.4,360.4c-5.4,0-5.4,0-4.7,5.2 c6.3,48.3,1" +
  "2.7,96.6,19,144.9c0.5,5.2,1.3,10.6,2,15.7c0.5,4.1,0.7,4.3,5,4.3c34.7,0,69.4,0.2,104.1,0.2 c135,0.2,269.9,0.4,4" +
  "04.9,0.7c4.7,0,4.8-0.4,4.5-5c-3.4-38.6-6.6-77.4-10-116.1c-1.3-15.4-2.7-30.9-3.9-46.3 c-0.2-2.9-1.6-3.6-4.3-3.6" +
  "c-47.4,0-95,0-142.4,0c-39,0-77.8,0-116.6,0c0-0.2,0-0.2,0,0C206.1,360.4,120,360.4,34.4,360.4z M627.4,202.7c-0.4" +
  "-6.3-1.3-12.3-2.7-18.6c-20.2,52.9-40.6,106.1-60.8,159c-0.5,0-0.7,0.2-0.9,0c-5.2-4.7-11.3-4.8-17.9-4.8 c-160.3," +
  "0-320.5,0-480.8,0c-8.2,0-16.3,0-24.5,0c-5.7,0-6.3,0.4-7.9,6.8c1.3,0,2.3,0,3.4,0c89.4,0,178.7,0,268.1,0 c82.1,0" +
  ",164.4,0,246.5,0c7.2,0,14.3,6.6,14.8,13.6c3.8,42.2,7.3,84.4,11.1,126.6c1.1,12.3,2.1,24.5,3.2,37.6 c2.5-7.7,5-1" +
  "4.7,7.2-21.6c2.1-7.5,3.8-15.2,6.1-22.5c10.2-31.7,35.2-110,46.9-146.1c1.3-3.8,1.6-7.5,1.1-11.3l-7.2-52.2 L627.4" +
  ",202.7z M292.6,373.1c25.4,0,50.8,0,76.4-0.2c35.6,0,71,0,106.4,0c4.1,0,7.2,1.6,8.8,5.4c0.7,2,0.9,4.1,1.1,6.3 c4" +
  ".1,41.9,8,83.7,12.2,125.6c0.7,7.9-2.1,11.3-10.2,11.3c-30.9,0-61.7,0-92.6,0c-88.5,0-177.1,0-265.6,0c-7,0-10-2.7" +
  "-10.9-9.3 c-5.5-42.9-10.9-85.9-16.5-128.8c-0.9-6.6,2.3-10.2,8.9-10.2C171.2,373.1,232,373.1,292.6,373.1L292.6,3" +
  "73.1z M111.8,379.9 c-3.6,0-3.9,0.4-3.4,3.9c5.2,40.1,10.4,80.3,15.6,120.6c0.2,2.1,0.5,4.5,0.7,6.6c0.2,2.5,1.4,3" +
  ".6,3.9,3.6c4.7,0,9.1,0,13.8,0 c113.9,0,227.7,0,341.6,0c6.8,0,6.8,0,6.1-7.2c-2.5-24.7-5-49.5-7.3-74.4c-1.6-16.3" +
  "-3-32.6-4.7-48.8c-0.5-4.1-0.7-4.3-5-4.3 c-59.9,0-120,0-180.1,0C232.7,379.9,172.3,379.9,111.8,379.9z M386.2,494" +
  "c0.2,2.3-0.9,2.7-2.9,2.7c-4.1,0-8.4,0-12.9,0 c0.2,2.3,0.4,4.1,0.5,6.1c0.4,3.8-0.4,4.7-4.3,4.7c-10.9,0-21.6-0.2" +
  "-32.6,0c-3.2,0-4.7-0.9-4.5-4.1c0.2-1.4-0.4-3-0.4-4.5 c0-1.6-0.7-2.3-2.5-2.3c-3,0.2-6.3-0.2-9.5,0c-2.3,0.2-3.2-" +
  "0.7-3.4-3c-0.9-9.1-2-18.4-2.9-27.5c-0.4-3.8-0.7-7.5-1.1-11.4 c24.3,0,47.9,0,72.1,0C383.5,467.9,384.7,481,386.2" +
  ",494z M325.9,467.7c-0.2-2.5-0.2-4.8-0.7-7c-0.2-0.9-2-1.3-3-2 c-0.2,0.4-0.5,0.5-0.7,0.9c0.2,2.5,0.4,5.2,0.7,8C3" +
  "23.6,467.7,324.5,467.7,325.9,467.7z M334.3,460.8c-0.2-0.7-2-1.1-3.8-2 c0.2,3.4,0.2,5.5,0.7,7.7c0.2,0.9,2,1.3,3" +
  ",2c0.2-0.4,0.5-0.5,0.7-0.9C334.8,465.2,334.8,462.9,334.3,460.8z M369.7,467.9 c-0.2-2.9-0.5-5.5-0.7-8.4c-1.3,0-" +
  "2.1,0-3.6,0c0.4,2.7,0.5,5.4,0.9,8.2C367.4,467.7,368.3,467.9,369.7,467.9z M343.2,460.8 c-0.2-0.7-1.8-1.3-3.2-2." +
  "3c0,9.7,0,10.4,3.8,8.9C343.6,465.4,343.6,463.1,343.2,460.8z M360.4,462c-0.2-2.7-1.3-3.2-3.6-2.1 c0.2,1.8,0.4,3" +
  ".6,0.4,5.4c0,2.7,1.3,3.2,3.8,2.3C360.8,465.6,360.6,463.8,360.4,462z M348.2,459.7c0.4,2.7,0.5,5.2,0.7,8 c1.1,0," +
  "2.1,0,3.4,0c-0.2-2.7-0.4-5.4-0.7-8C350.6,459.7,349.7,459.7,348.2,459.7z M134.3,454.5c22.5,0,45.3,0,67.8,0 c2,0" +
  ",2.5,0.7,2.7,2.5c1.4,12,2.7,24,4.1,36c0,1.1,0.2,2,0.2,3.6c-5.4,0-10.2,0-15.4,0c0.2,2.5,0.4,4.3,0.5,6.3 c0.4,4." +
  "1-0.2,4.7-4.3,4.7c-9.3,0-18.6-0.2-27.9-0.2c-8,0-8.2,0.2-9.3-7.9c-0.4-2.7-1.4-3-3.8-3c-3.8,0.2-7.3,0-11.3,0 c-1" +
  ".8-14.1-3.4-27.7-5.2-41.7C133.4,454.7,133.8,454.5,134.3,454.5z M154.4,466.1c0,0.5,0.2,1.1,0.4,1.6c1.1,0,2.1,0," +
  "3.6,0 c-0.4-2.7-0.5-5.4-0.9-8.2c-1.3,0-2.3,0-3.9,0C153.8,462,154,464.2,154.4,466.1z M145.1,467.7c1.4,0,2.5,0,3" +
  ".6,0 c-0.4-9.1-0.4-9.1-4.5-7.9C144.5,462.5,144.9,465,145.1,467.7z M192.1,467.7c-0.2-2.5-0.2-4.8-0.7-7.2c-0.2-0" +
  ".5-2-0.9-3.2-1.4 C188,467,188.5,467.9,192.1,467.7z M163.5,465.9c0.2,2.3,1.4,2.3,3.6,1.8c-0.4-2.5-0.4-4.8-0.9-7" +
  "c-0.2-0.7-1.8-1.1-3.6-2 C163.1,461.8,163.3,463.8,163.5,465.9z M179.9,459.7c-0.5,6.1,0.4,8.2,3.4,7.9C183.9,461." +
  "1,183.2,459.3,179.9,459.7z M171.9,459.9 c-0.4,6.6,0.2,8,3.4,7.7C175.7,461.1,174.9,459.3,171.9,459.9z M200.9,43" +
  "7.1c-22.7,0.2-45.6,0.2-68.3,0.2c-2,0-2.3-0.9-2.5-2.5 c-0.9-8-2-16.3-3-24.3c-0.5-4.5-1.1-8.8-1.6-13.8c5,0,9.5,0" +
  ",14.3,0c-0.4-2.7-0.4-5-0.7-7.2c-0.5-2.9,0.5-3.4,3.2-3.4 c10.9,0,21.8,0,32.7,0c8.9,0.2,7.7-1.1,8.8,7.9c0,0.4,0," +
  "0.5,0,0.7c0,1.8,0.7,2.3,2.5,2.3c2.7,0,5.5,0.2,8.2,0 c2.5-0.2,3.4,0.5,3.6,3c0.5,5.9,1.3,11.8,2,17.7c0.7,6.4,1.4" +
  ",12.7,2.1,19.1C201.2,437.1,201,437.3,200.9,437.1z M164.7,398.3 c-0.4-2.5-0.5-4.8-0.9-7.5c-2,0-3.8,0-5.7,0C157." +
  "6,398.9,157.9,399.4,164.7,398.3z M145.2,391c0.4,2.5,0.5,4.8,0.7,7.5 c1.8,0,3.6,0,5.5,0C151.1,390.3,151.1,390.3" +
  ",145.2,391z M171.4,398.5c2,0,3.6,0,5.4,0c-0.2-8.9,0-8.2-6.1-7.3 C170.8,393.7,171.2,396,171.4,398.5z M406.6,496" +
  ".5c-2.3,0.2-3.2-0.5-3.4-2.9c-0.7-9.5-2-19-2.9-28.4c-0.4-3.6-0.5-7-0.9-10.6 c0.9-0.2,1.1-0.4,1.4-0.4c22.4,0,44." +
  "7,0,67.1,0c1.8,0,2.3,0.5,2.5,2.3c0.7,8.9,1.6,17.7,2.5,26.7c0.4,4.3,0.7,8.6,1.3,13.4 c-5.2,0-10,0-15,0c0.2,2.7," +
  "0.4,5,0.5,7.3c0.4,2.3-0.7,3.4-3,3.4c-11.6,0-23.1,0-34.7,0c-2.3,0-3.2-1.1-3.4-3.2 c-0.2-2.3-0.5-4.8-0.9-7.5C413" +
  ".7,496.7,410.1,496.5,406.6,496.5z M411.9,467.5c1.1,0.2,2,0.2,3.6,0.4c-0.4-2.7-0.4-5-0.9-7.3 c-0.4-0.7-2-1.1-3." +
  "6-2C411.4,462.5,411.6,465,411.9,467.5z M423.4,461.5c0-2.5-1.3-2.7-3.2-2c-0.5,6.6,0.2,8.2,3.8,8.2 C423.7,465.6," +
  "423.5,463.6,423.4,461.5z M457.2,461.8c-0.2-2.3-1.3-2.9-3.6-2c0.2,2.1,0.2,4.3,0.7,6.4c0.2,0.7,1.4,1.3,2.3,2 c0." +
  "4-0.4,0.5-0.5,0.9-0.9C457.4,465.6,457.2,463.6,457.2,461.8z M428.9,459.7c-0.9,5.4,0.2,8.2,3.2,8 C432.5,460.2,43" +
  "2.1,459.3,428.9,459.7z M448.8,467.7c0.7-6.4,0-8.4-3.2-8C445.4,467.4,445.5,467.9,448.8,467.7z M440.5,467.5 c0.7" +
  "-6.3-0.2-8.6-3.4-7.7C437.3,467.9,437.3,467.9,440.5,467.5z M317.5,389.6c-0.5-2.7,0.5-3.2,3-3.2c10.7,0,21.5,0,32" +
  ".2,0 c8.2-0.2,8.2-0.2,9.3,8c0,0.2,0,0.2,0,0.4c0,1.8,0.7,2.3,2.5,2.3c2.7,0,5.5,0.2,8.2,0c2.3-0.2,3.2,0.5,3.4,2." +
  "9 c0.5,7.2,1.4,14.1,2.1,21.3c0.5,5.2,1.1,10.6,1.6,15.9c-1.3,0-2,0.2-2.9,0.2c-22.2,0.2-44.4,0-66.5,0.2c-2.1,0-2" +
  ".7-0.7-2.9-2.7 c-0.7-8.4-1.6-16.6-2.5-25c-0.4-4.1-0.7-8.2-1.3-12.7c4.8,0,9.3,0,14.1,0C317.7,394.2,317.7,391.9," +
  "317.5,389.6z M343.4,397.8 c-0.2-2.5-0.4-4.7-0.5-7.2c-2,0-3.9,0-6.1,0c0.2,2.5,0.5,4.7,0.7,7.2C339.7,397.8,341.5" +
  ",397.8,343.4,397.8z M323.9,390.6 c0.4,2.5,0.5,4.8,0.9,7.3c2,0,3.6,0,5.7,0c-0.2-2.5-0.5-4.8-0.7-7.3C327.9,390.6" +
  ",326.2,390.6,323.9,390.6z M350.4,397.8 c1.8,0,3.4,0,5,0c0.5-7.5,0.2-7.9-5.9-7C349.7,393.3,350,395.5,350.4,397." +
  "8z M222.9,454.3c22.5,0,44.9-0.2,67.4,0 c0.7,0,2,1.3,2.1,2.1c1.3,10.2,2.3,20.2,3.4,30.4c0.4,3,0.5,6.1,0.9,9.5c-" +
  "5.2,0-10,0-15,0c0.2,2,0.4,3.6,0.5,5.2 c0.5,5.4,0.2,5.7-5,5.7c-9.7,0-19.3-0.2-29-0.2c-7.3,0.2-6.1,0.4-6.8-5.7c-" +
  "0.2-0.7-0.4-1.4-0.4-2.1c0-2.3-1.1-2.7-3.2-2.7 c-3.9,0.2-7.7,0-11.6,0c-1.6-14.1-3.2-27.9-4.8-41.7C222.2,454.7,2" +
  "22.3,454.5,222.9,454.3z M233.2,459.7c0.2,2.3,0.2,4.7,0.7,7 c0.2,0.7,2,1.1,3.4,1.8C237,459.3,237,459.3,233.2,45" +
  "9.7z M245.6,467.5c0.7-6.6,0-8.4-3.4-7.9C241.5,465.8,242.5,468.1,245.6,467.5 z M251.1,459.5c-1.1,5.5,0,8.6,3.2," +
  "8C254.7,460.6,254.2,459.5,251.1,459.5z M275.8,459.5c0.4,2.5,0.4,4.8,0.9,7.2 c0.2,0.7,1.4,1.1,2.3,1.6c0.4-0.2,0" +
  ".5-0.4,0.9-0.5c-0.4-2.7-0.5-5.4-0.9-8.2C277.8,459.5,276.9,459.5,275.8,459.5z M262.8,467.5 c0.7-5.5-0.4-8-3.4-7" +
  ".9C259.4,467.4,259.7,467.9,262.8,467.5z M270.8,467.7c0.9-5-0.2-8.2-3.2-8 C267.6,467.4,267.8,467.9,270.8,467.7z" +
  " M407.5,389.6c-0.4-2.7,0.4-3.4,3-3.4c10.6,0,20.9,0,31.5,0c10,0,8-0.7,8.9,7.9 c0.2,2,0.9,3,3,2.9c2.5-0.2,5.2,0." +
  "2,7.9,0c2.3-0.2,3.2,0.7,3.4,3c0.5,8.6,1.6,17,2.3,25.4c0.4,3.9,0.5,7.7,0.9,11.8 c-1.4,0-2.1,0.2-3,0.2c-21.8,0.2" +
  "-43.6,0.2-65.5,0.2c-2,0-2.7-0.7-2.9-2.7c-0.9-8.9-1.8-17.7-2.7-26.7c-0.4-3.4-0.7-7-1.1-11.1 c5,0,9.5,0,14.5,0C4" +
  "07.6,394.2,407.5,391.9,407.5,389.6z M432,398.2c0.5-7.5,0.2-8-5.7-7.2C425.7,398.5,426.2,399.2,432,398.2z M419.1" +
  ",391c-1.8,0-3.4,0-4.8,0c-1.3,7-0.4,8.2,5.7,7.2C419.6,395.6,419.4,393.3,419.1,391z M438.6,391c-1.1,6.6,0,8.2,5." +
  "5,7.3 c-0.2-2.3-0.5-4.7-0.7-7.3C441.4,391,440,391,438.6,391z M228.4,389.6c-0.5-2.5,0.5-3.2,2.9-3.2c12.3,0,24.5" +
  ",0,36.7,0 c2.3,0,3.6,0.7,3.8,3.2c0,1.3,0.4,2.5,0.4,3.8c0,3,0.9,4.3,4.1,3.9c2.5-0.4,4.8,0,7.3-0.2c2.1-0.2,2.9,0" +
  ".7,3,2.9 c0.5,5.5,1.3,10.9,1.8,16.5c0.7,6.8,1.4,13.6,2.1,20.6c-0.9,0.2-1.6,0.4-2.1,0.4c-22.2,0-44.4,0-66.5,0c-" +
  "2,0-2.5-0.9-2.7-2.7 c-0.7-7.5-1.6-15.2-2.5-22.7c-0.5-4.8-1.3-9.5-1.8-14.8c4.8,0,9.3,0,14.3,0C229,394.2,228.8,3" +
  "91.9,228.4,389.6z M253.6,398 c0.4-7.5,0.2-7.9-6.1-7C247.9,398.9,247.9,399,253.6,398z M235.4,391.2c-0.7,7,0,8,5" +
  ".7,7C240.9,389.9,241.1,390.1,235.4,391.2z M260.6,398.3c1.6,0,3,0,4.5,0c1.3-6.4,0-8.2-5.4-7.2C260.1,393.7,260.3" +
  ",396,260.6,398.3z";
const X_POE_FACE =
  "M543.9,324.2l-478.8-1c-4.9,0-8.3-5-6.5-9.6l51.7-128.5c2.1-5.3,7.3-8.8,13-8.7l472.7,0.5 c4.8,0,8.2,4.8,6.6,9.3L" +
  "557,314.9C555.1,320.5,549.8,324.2,543.9,324.2z";
const XPOE_SVG = `<svg class="xpoe-icon" viewBox="0 0 708.7 708.7" aria-hidden="true"><path fill="#D4F28B" d="M0,551.2l0-393.7C0,70.5,70.5,0,157.5,0l393.7,0c87,0,157.5,70.5,157.5,157.5v393.7 c0,87-70.5,157.5-157.5,157.5H157.5C70.5,708.7,0,638.2,0,551.2z"/><path fill="#2F3D0F" d="${X_POE}"/><path fill="#D4F28B" d="${X_POE_FACE}"/></svg>`;
// assets/knx.svg: a KNX actuator, the KNX logo as it is (Wikimedia Commons KNX_logo.svg) in a white tile, as the X-PoE icon.
const KNX_SVG = `<svg class="xpoe-icon" viewBox="0 0 708.7 708.7" aria-hidden="true"><path fill="#FFFFFF" stroke="#DDE1E4" stroke-width="10" d="M0,551.2V157.5C0,70.5,70.5,0,157.5,0H551.2c87,0,157.5,70.5,157.5,157.5V551.2c0,87-70.5,157.5-157.5,157.5H157.5C70.5,708.7,0,638.2,0,551.2Z"/><path fill="#006BB6" d="M353.39,244.31C353.39,244.31 428.2,243.6 496.35,265.36C564.52,287.1 608.52,326.29 608.52,326.29L654.42,326.3C654.42,326.3 606.18,273.12 513.39,240.49C420.61,207.88 353.39,211.89 353.39,211.89L353.39,244.31Z"/><path fill="#0CB14B" d="M197.65,238.95C110.47,266.4 52.34,326.31 52.34,326.31L98.27,326.3C98.27,326.3 136.3,289.18 209.81,265.88C283.3,242.59 353.26,244.32 353.26,244.32L353.26,211.9C353.26,211.9 285.34,208.4 197.65,238.95Z"/><path fill="#8E979D" d="M315.74,335.37L386.99,435.85L386.61,335.69L432.23,335.58L432.26,495.65L379.55,495.64L305.98,396.24L305.19,495.64L260.13,495.64L260.13,335.35Z"/><path fill="#006BB6" d="M656.5,496.97L601.34,496.69L552.9,438.94L496.37,496.97L450.33,496.97L531.81,413.83L467,336.59L520.76,336.63L561.3,383.89L608.3,336.63L654.33,336.63L582.38,409.01Z"/><path fill="#0CB14B" d="M152.57,410.89L146.04,402.66L211.28,336.48L164.66,336.48L98.23,404.02L98.23,336.64L52.31,336.64L52.2,496.96L98.23,496.97L98.23,451.18L116.42,432.74L170.24,496.79L225.3,496.78Z"/></svg>`;

const sunSvg = (cls, title = "") =>
  `<svg class="${cls} svg-icon" viewBox="0 0 24 24" ${title ? `role="img" aria-label="${title}"><title>${title}</title>` : 'aria-hidden="true">'}<path d="${SUN_PATH}"/></svg>`;
// KNX (xp-master docs/knx.md): the usual address layout (a middle group per function), and how each
// function is called and tagged on its address chips.
const KNX_LAYOUT = { switch: 0, switch_state: 1, brightness: 2, brightness_state: 3, dim: 4, kelvin: 5, kelvin_state: 6, scenes: 7 };
const KNX_LAYOUT_ROWS = [
  ["switch", "Switch", "mdi:power", ""],
  ["switch_state", "Switch status", "mdi:power", "back to KNX"],
  ["brightness", "Brightness · level", "mdi:brightness-6", ""],
  ["brightness_state", "Brightness · level status", "mdi:brightness-6", "back to KNX"],
  ["dim", "Dimming", "mdi:gesture-tap-hold", "while a button is held"],
  ["kelvin", "Colour temperature", "mdi:thermometer", "tunable white"],
  ["kelvin_state", "Colour temperature status", "mdi:thermometer", "back to KNX"],
  ["scenes", "Scene recall / off", "mdi:palette-outline", "each scene its own"],
];
/** A KNX group address as one number: 1/2/3, 1/515 and 2563 are the same address. */
const knxNumber = (a) => {
  const p = String(a).split("/").map(Number);
  return p.length === 3 ? (p[0] << 11) | (p[1] << 8) | p[2] : p.length === 2 ? (p[0] << 11) | p[1] : p[0];
};
const KNX_FUNCTIONS = {
  lights: (l) => ["switch", "switch_state", "brightness", "brightness_state", "dim", ...(l?.kind === "tunable_white" ? ["kelvin", "kelvin_state"] : [])],
  groups: () => ["switch", "switch_state", "level", "level_state", "dim"],
  scenes: () => ["number", "switch"],
  circadian: () => ["switch", "switch_state"],
};
const KNX_LABELS = { switch: "Switch", switch_state: "Switch status", brightness: "Brightness", brightness_state: "Brightness status",
  dim: "Dimming (hold)", kelvin: "Colour temperature", kelvin_state: "Colour temperature status", level: "Level",
  level_state: "Level status", number: "KNX scene number (1-64)" };
const KNX_SHORT = { switch: "On/off", switch_state: "On/off", brightness: "%", brightness_state: "%", level: "%", level_state: "%",
  dim: "Hold", kelvin: "K", kelvin_state: "K", number: "Scene" };
const DMX_POLL_MS = 250;
const DMX_SLOTS = 512;
const DMX_ROW = 16; // channels per line of the DMX monitor: an 8-bit block, or half a 16-bit one
// An XP-Mini's DMX block: 16 channels at 8-bit (one per output), 32 at 16-bit (coarse, fine).
const dmxSize = (resolution) => (resolution === 16 ? 32 : 16);
const dmxRange = (start, resolution) => `${start}–${start + dmxSize(resolution) - 1}`;

const APP_ICONS = {
  SmartThings: "mdi:hub-outline",
  "Google Home": "mdi:google-home",
  "Amazon Alexa": "mdi:amazon-alexa",
  "Apple Home": "mdi:apple",
  "Home Assistant": "mdi:home-assistant",
};

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Colour ranges of tunable-white strips; the first is the default (Visiolite strips).
const CCT_DEFAULT = [2200, 5000];
/** A colour temperature as a colour (the approximation Home Assistant's own slider uses). */
const kelvinRgb = (kelvin) => {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return `rgb(${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v)))).join(", ")})`;
};

// On, and on and off in turn, of a group or a port: a level is optional.
const ACTION_LEVEL_KINDS = ["group_on", "group_toggle", "port_on", "port_toggle"];

const CCT_PRESETS = [
  { label: "Visiolite strip", range: CCT_DEFAULT },
  { label: "Warm to daylight", range: [2700, 6500] },
  { label: "Warm to cool", range: [3000, 6000] },
];
const cctLabel = ([warm, cool]) => `${warm}–${cool} K`;

// Closed cards on the Overview tab, remembered in this browser only ("master:<id>", "mini:<id>/<uid>");
// and the Settings tab's sections that are open ("open:<entry>/<section>": they start closed).
const COLLAPSED_KEY = "netroni-collapsed";
const loadCollapsed = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "[]"));
  } catch (_err) {
    return new Set();
  }
};

const portOf = (light) => Number(/^port(\d+)/.exec(light.key)?.[1]);
// "3A", "3T"; a KNX actuator's channel: "Ch 3"
const tagOf = (light) => (/^Channel \d+$/.test(light.default_name || "") ? `Ch ${portOf(light)}` : light.key.replace(/^port/, "").toUpperCase());

// An X-PoE switch (Amatis) is shown as one of the XP-Master's minis. It has a `features` list and
// offers only what is named there; an XP-Mini has no list and does everything. Only an XP-Master that
// knows the switches sends any of this (master.xpoe), so without one nothing here changes.
const can = (mini, feature) => !mini?.features || mini.features.includes(feature);
const isSwitch = (mini) => Boolean(mini?.xpoe);
// A KNX actuator (xp-master docs/knx.md): a mini whose channels are lights, sent over KNX. Only an
// XP-Master that drives them (master.knx_devices) sends one.
const isKnx = (mini) => Boolean(mini?.knx);
const isXpMini = (mini) => !isSwitch(mini) && !isKnx(mini);
const KNX_CHANNEL_MAX = 8;
const KNX_DEV_FIELDS = [["switch", "Switch"], ["switch_state", "Switch status"], ["brightness", "Brightness"], ["brightness_state", "Brightness status"]];
/** A KNX group address as ETS writes it: 1/2/3 (31/7/255), 1/515 (31/2047) or 2563 (1-65535). */
const knxAddressOk = (a) => {
  let m;
  if ((m = a.match(/^(\d{1,2})\/(\d{1,2})\/(\d{1,3})$/))) return +m[1] <= 31 && +m[2] <= 7 && +m[3] <= 255 && knxNumber(a) > 0;
  if ((m = a.match(/^(\d{1,2})\/(\d{1,4})$/))) return +m[1] <= 31 && +m[2] <= 2047 && knxNumber(a) > 0;
  return /^\d{1,5}$/.test(a) && +a >= 1 && +a <= 65535;
};
const macText = (mac) => (mac || "").match(/../g)?.join(":") || "";
// A switch that was seen on the network and not added: what we say about it, by the XP-Master's reason.
const FOUND_TEXT = {
  needs_login: "This switch requires a login. Enter it to add the switch.",
  removed: "The switch was removed earlier and therefore cannot be added again automatically.",
  unreachable: "The switch is visible on the network but does not respond yet. A new attempt is made every minute.",
  wrong_switch: "A different switch responds at this switch's address, so it has not been added.",
  error: "The switch sent an unexpected response. A new attempt is made every minute.",
};

class NetroniPanel extends HTMLElement {
  constructor() {
    super();
    this._tab = "installation";
    this._data = null; // {masters: [...]} from netroni/subscribe
    this._error = null;
    this._dialog = null; // the open dialog: {kind, ...}
    this._identified = new Map(); // "entry|uid|port" -> {lightIds, until}
    this._matter = {}; // entry_id -> status from netroni/matter_status
    this._remote = {}; // entry_id -> status from netroni/remote_status (this XP-Master's remote access)
    this._remoteClosesAt = {}; // entry_id -> ms, when its remote access pairing window closes
    this._windowClosesAt = {}; // entry_id -> ms, when the open pairing window closes (from the bridge)
    this._dmx = {}; // entry_id -> netroni/dmx_snapshot result (plus fps, measured here)
    this._artnet = {}; // entry_id -> netroni/artnet_status result, or {failed}
    this._mqtt = {}; // entry_id -> netroni/mqtt_status result, or {failed}
    this._control = {}; // entry_id -> netroni/control_status result, or {failed}
    this._rs485 = {}; // entry_id -> netroni/rs485_status result ({available: false} but on an IPCBOX), or {failed}
    this._rs485Draft = {}; // entry_id -> {ch0_ch1, ch2_ch3}: the RS-485 pairs as chosen, before Save
    this._rs485Restart = {}; // entry_id -> ms: saved with new ports, the service restarting since then
    this._knx = {}; // entry_id -> netroni/knx_status result, or {failed}
    this._knxScan = {}; // entry_id -> {scanning} | {gateways} | {failed}: the last search
    this._knxEdit = null; // "entry|kind|id" whose KNX addresses are open for editing
    this._knxTool = {}; // entry_id -> {main, middles, replace}: the address layout tool, as typed
    this._knxDev = null; // the KNX actuator being added or edited: {entry, uid (null: new), name, channels, errors}
    this._sacn = {}; // entry_id -> netroni/sacn_status result, or {failed}
    this._circadian = {}; // entry_id -> netroni/circadian_status result, or {failed}
    this._circEditors = {}; // entry_id -> its <netroni-circadian>, kept across redraws
    this._relay = {}; // entry_id -> netroni/relay_status result, or {failed}
    this._dmxPct = false; // show values as % instead of 0-255
    this._dmxSel = null; // "entry|address" of the channel shown in the info line
    this._dmxSig = ""; // what the rendered grids are built from; a change means a full re-render
    this._busy = false;
    this._collapsed = loadCollapsed();
    this._focusMini =new URLSearchParams(location.search).get("mini"); // from a device page's "Configure"
    this._stateSig = "";
    this._ticks = 0;
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div id="main"></div><div id="dialog"></div>`;
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
    this.shadowRoot.addEventListener("input", (ev) => {
      if (this._dialog?.kind === "scene") {
        if (ev.target.id === "scene-name") this._dialog.name = ev.target.value;
        if (ev.target.id === "scene-start") this._dialog.transition = ev.target.value;
        if (ev.target.id === "scene-end") this._dialog.transitionEnd = ev.target.value;
        if (ev.target.dataset?.action === "scene-brightness") {
          const pct = this.shadowRoot.querySelector(`[data-pct="${CSS.escape(ev.target.dataset.key)}"]`);
          if (pct) pct.textContent = `${Math.round((Number(ev.target.value) / 255) * 100)} %`;
        }
        if (ev.target.dataset?.action === "scene-kelvin") {
          const kv = this.shadowRoot.querySelector(`[data-kv="${CSS.escape(ev.target.dataset.key)}"]`);
          if (kv) kv.textContent = `${ev.target.value} K`;
        }
        return;
      }
      const knxAction = ev.target.dataset?.action;
      if (knxAction === "knx-main" || knxAction === "knx-middle") {
        const entry = ev.target.dataset.entry;
        const tool = this._knxTool[entry];
        if (!tool) return;
        const value = ev.target.value === "" ? "" : Number(ev.target.value);
        if (knxAction === "knx-main") {
          tool.main = value;
          this.shadowRoot.querySelectorAll(`[data-main="${CSS.escape(entry)}"]`).forEach((el) => (el.textContent = value === "" ? "–" : value));
        } else {
          tool.middles[ev.target.dataset.function] = value;
          if (ev.target.dataset.function === "scenes") {
            const el = this.shadowRoot.querySelector(`[data-scene-middle="${CSS.escape(entry)}"]`);
            if (el) el.textContent = value === "" ? "–" : value;
          }
          const values = Object.values(tool.middles);
          this.shadowRoot.querySelectorAll(`.knx-seg.edit[data-entry="${CSS.escape(entry)}"]`).forEach((el) => {
            const v = el.value === "" ? NaN : Number(el.value);
            el.classList.toggle("bad", !(Number.isInteger(v) && v >= 0 && v <= 7) || values.filter((x) => x === v).length > 1);
          });
        }
        return;
      }
      if (ev.target.id === "dmx-start" && this._dialog?.kind === "dmx") {
        this._dialog.start = Number(ev.target.value);
        this._showDmxCheck();
        return;
      }
      if (ev.target.id !== "cct-warm" && ev.target.id !== "cct-cool") return;
      const { warm, cool } = this._cctInputs();
      Object.assign(this._dialog, { warm, cool, custom: true });
      const labels = this.shadowRoot.getElementById("cct-labels");
      if (labels && warm && cool) labels.innerHTML = this._cctLabels(warm, cool);
      const bar = this.shadowRoot.getElementById("cct-bar");
      if (bar && warm && cool) bar.style.background = this._cctGradient(warm, cool);
    });
    this.shadowRoot.addEventListener("mouseover", (ev) => {
      const cell = ev.target.closest?.(".dmx-grid .dmx-cell");
      if (cell) this._selectSlot(cell.dataset.entry, Number(cell.dataset.addr));
    });
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this._dialog) this._closeDialog();
      if (ev.key === "Enter" && ev.target.matches?.("input") && this._dialog?.kind === "edit") this._saveLight();
      if (ev.key === "Enter" && ev.target.matches?.("input") && !this._busy) {
        if (this._dialog?.kind === "xpoe-add") this._xpoeAdd();
        if (this._dialog?.kind === "xpoe-login") this._xpoeLogin();
      }
    });
  }

  // --- Home Assistant interface -------------------------------------------------------------

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._subscribe();
    const sig = this._stateSignature();
    if (sig !== this._stateSig) {
      this._stateSig = sig;
      this._renderMain();
      this._circadianSoon();
    }
  }

  /** A light changed: circadian's status again shortly (a change by hand pauses a light: its icon goes grey). */
  _circadianSoon() {
    if (this._tab === "circadian" || !Object.values(this._circadian).some((st) => st?.profiles?.length)) return;
    clearTimeout(this._circTimer);
    this._circTimer = setTimeout(() => this._loadCircadian(true), 1500);
  }

  set narrow(narrow) {
    this._narrow = narrow;
    this._renderMain();
  }

  set panel(_panel) {}
  set route(_route) {}

  connectedCallback() {
    // Home Assistant may keep the panel element between visits: look at the link again each time.
    const focus = new URLSearchParams(location.search).get("mini");
    if (focus) {
      this._focusMini = focus;
      this._tab = "installation";
      this._renderMain();
    }
    if (this._hass && !this._unsub) this._subscribe();
    this._timer = setInterval(() => this._tick(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._stopDmxPoll();
    this._unsub?.then((unsub) => unsub()).catch(() => {});
    this._unsub = null;
  }

  get _admin() {
    return Boolean(this._hass?.user?.is_admin);
  }

  _subscribe() {
    this._unsub = this._hass.connection.subscribeMessage((msg) => this._onMessage(msg), {
      type: "netroni/subscribe",
    });
    this._unsub.catch((err) => {
      this._error = err.message || String(err);
      this._renderMain();
    });
  }

  _onMessage(msg) {
    if (msg.kind === "overview") {
      this._data = msg.data;
      this._error = null;
      this._renderMain();
      if (this._tab === "matter") this._refreshMatter();
      if (this._tab === "remote") this._refreshRemote();
      if (this._tab !== "dmx") this._refreshDmx(); // is there DMX output to show a tab for?
      this._loadCircadian();
    } else if (msg.kind === "identified") {
      this._onIdentified(msg);
    }
  }

  /** What a re-render depends on besides the overview: light states and the user's rights. */
  _stateSignature() {
    if (!this._data || !this._hass) return "";
    const parts = [this._admin];
    for (const master of this._data.masters) {
      for (const light of master.lights) {
        const st = this._hass.states[light.entity_id];
        parts.push(st ? `${st.state}/${st.attributes.brightness}/${st.attributes.color_temp_kelvin}` : "-");
      }
      for (const group of master.groups || []) {
        const st = this._hass.states[group.entity_id];
        parts.push(st ? `${st.state}/${st.attributes.brightness}` : "-");
      }
    }
    return parts.join("|");
  }

  _tick() {
    this._ticks += 1;
    const now = Date.now();
    let expired = false;
    for (const [key, item] of this._identified) {
      if (item.until <= now) {
        this._identified.delete(key);
        expired = true;
      }
    }
    if (expired) this._renderMain();
    if (this._tab === "matter") {
      this._updateCountdowns();
      if (this._ticks % MATTER_POLL_S === 0) this._refreshMatter();
    }
    if ((this._tab === "settings" || this._tab === "installation") && this._ticks % ARTNET_POLL_S === 0) this._refreshArtnet();
    if (this._tab === "remote") {
      this._updateRemoteCountdowns();
      // While a pairing window is open, look often: the pairing appears as soon as it is made.
      const open = Object.keys(this._remoteClosesAt).length > 0;
      if (this._ticks % (open ? 2 : MATTER_POLL_S) === 0) this._refreshRemote();
    }
  }

  // --- events and actions -------------------------------------------------------------------

  _onIdentified(msg) {
    const key = `${msg.entry_id}|${msg.uid}|${msg.port}`;
    this._identified.set(key, { lightIds: msg.light_ids || [], until: Date.now() + HIGHLIGHT_MS });
    this._tab = "installation";
    const identifiedMaster = this._master(msg.entry_id);
    if (identifiedMaster) this._openCards(identifiedMaster, msg.uid); // the port must be visible
    this._stopDmxPoll();
    this._renderMain();
    requestAnimationFrame(() =>
      this.shadowRoot.getElementById(`port-${msg.uid}-${msg.port}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
    );
    const master = this._master(msg.entry_id);
    const light = master?.lights.find((l) => (msg.light_ids || []).includes(l.id));
    if (light && this._admin && !this._dialog) this._openEdit(msg.entry_id, light, true);
    else if (light) this._toast(`${light.default_name} of ${this._miniName(master, msg.uid)} identified itself`);
  }

  _onClick(ev) {
    const el = ev.target.closest?.("[data-action]");
    if (!el || el.disabled) return;
    const d = el.dataset;
    switch (d.action) {
      case "menu":
        this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
        break;
      case "tab":
        this._tab = d.tab;
        this._renderMain();
        if (this._tab === "matter") this._refreshMatter();
        if (this._tab === "remote") this._refreshRemote();
        if (this._tab === "settings" || this._tab === "installation") this._refreshArtnet();
        if (this._tab === "circadian") this._loadCircadian(true);
        if (this._tab === "dmx") this._startDmxPoll();
        else this._stopDmxPoll();
        break;
      case "dmx-slot":
        this._selectSlot(d.entry, Number(d.addr));
        break;
      case "device":
        history.pushState(null, "", `/config/devices/device/${d.device}`);
        window.dispatchEvent(new CustomEvent("location-changed"));
        break;
      case "collapse":
        this._setCollapsed([d.key], !this._collapsed.has(d.key));
        break;
      case "collapse-all":
        this._setCollapsed(this._data.masters.map((m) => this._masterKey(m)), true);
        break;
      case "expand-all":
        this._setCollapsed([...this._collapsed].filter((k) => !k.startsWith("open:")), false);
        break;
      case "more-info":
        if (d.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: d.entity }, bubbles: true, composed: true }));
        break;
      case "toggle":
        this._hass
          .callService("light", "toggle", { entity_id: d.entity })
          .catch((err) => this._toast(err.message || String(err)));
        break;
      case "identify":
        this._identify(d.entry, d.uid, Number(d.port));
        break;
      case "edit": {
        const light = this._master(d.entry)?.lights.find((l) => l.id === d.light);
        if (light) this._openEdit(d.entry, light, false);
        break;
      }
      case "save-light":
        this._saveLight();
        break;
      case "remove":
        this._openDialog({ kind: "remove", entry: d.entry, uid: d.uid });
        break;
      case "confirm-remove":
        this._removeMini();
        break;
      case "mini-actions":
        this._openDialog({ kind: "mini-actions", entry: d.entry, uid: d.uid });
        break;
      case "pack-actions":
        this._openDialog({ kind: "pack-actions", entry: d.entry, uid: d.uid });
        break;
      case "pack-rename":
        this._openDialog({ kind: "pack-rename", entry: d.entry, uid: d.uid, name: this._pack(d.entry, d.uid)?.name || "" });
        break;
      case "save-pack-name":
        this._renamePack();
        break;
      case "pack-remove":
        this._openDialog({ kind: "pack-remove", entry: d.entry, uid: d.uid });
        break;
      case "confirm-pack-remove":
        this._removePack();
        break;
      case "pack-firmware": {
        const pack = this._pack(d.entry, d.uid);
        this._closeDialog();
        if (pack?.firmware_entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: pack.firmware_entity }, bubbles: true, composed: true }));
        break;
      }
      case "goto-pack":
        this._closeDialog();
        this._tab = "scenes";
        this._stopDmxPoll();
        this._renderMain();
        requestAnimationFrame(() =>
          this.shadowRoot.getElementById(`pack-${d.entry}-${d.uid}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
        break;
      case "restart":
        this._closeDialog();
        this._restartMini(d.entry, d.uid);
        break;
      case "dmx": {
        const mini = this._mini(d.entry, d.uid);
        this._openDialog({ kind: "dmx", entry: d.entry, uid: d.uid, start: mini?.dmx_start, resolution: mini?.dmx_resolution || 8 });
        break;
      }
        break;
      case "confirm-dmx":
        this._setDmx();
        break;
      case "reset":
        this._openDialog({ kind: "reset", entry: d.entry, uid: d.uid });
        break;
      case "confirm-reset":
        this._resetMini();
        break;
      case "replace":
        this._openDialog({ kind: "replace", entry: d.entry, uid: d.uid });
        break;
      case "confirm-replace":
        this._replaceMini();
        break;
      case "cct": {
        const mini = this._mini(d.entry, d.uid);
        const range = this._cctRange(this._master(d.entry), mini, Number(d.port));
        const light = this._master(d.entry)?.lights.find((l) => l.mini_uid === d.uid && l.key === `port${d.port}t`);
        this._openDialog({ kind: "cct", entry: d.entry, uid: d.uid, port: Number(d.port), warm: range[0], cool: range[1],
          light: light?.id, follows: this._follows(d.entry, light?.id) });
        break;
      }
      case "goto-group":
        ev.stopPropagation();
        this._tab = "groups";
        this._stopDmxPoll();
        this._gotoGroup = `${d.entry}|${d.group}`;
        this._renderMain();
        requestAnimationFrame(() =>
          this.shadowRoot.getElementById(`group-${d.entry}-${d.group}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
        );
        clearTimeout(this._gotoTimer);
        this._gotoTimer = setTimeout(() => {
          this._gotoGroup = null;
          this._renderMain();
        }, 2500);
        break;
      case "goto-scene":
        ev.stopPropagation();
        this._tab = "scenes";
        this._stopDmxPoll();
        this._gotoScene = `${d.entry}|${d.scene}`;
        this._renderMain();
        requestAnimationFrame(() =>
          this.shadowRoot.getElementById(`scene-${d.entry}-${d.scene}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
        );
        clearTimeout(this._gotoTimer);
        this._gotoTimer = setTimeout(() => {
          this._gotoScene = null;
          this._renderMain();
        }, 2500);
        break;
      case "new-group":
        this._openDialog({ kind: "group", entry: d.entry, groupId: null, name: "", members: [], areaId: null, areaTouched: false, hideMembers: true });
        break;
      case "edit-group": {
        const group = this._master(d.entry)?.groups.find((g) => g.id === d.group);
        if (group) this._openDialog({ kind: "group", entry: d.entry, groupId: group.id, name: group.name, members: [...group.members], areaId: group.area_id, areaTouched: true, hideMembers: group.hide_members !== false });
        break;
      }
      case "save-group":
        this._saveGroup();
        break;
      case "delete-group":
        this._deleteGroup();
        break;
      case "new-scene":
        this._openDialog({ kind: "scene", entry: d.entry, sceneId: null, name: "", transition: "", transitionEnd: "", entries: {} });
        break;
      case "edit-scene": {
        const scene = this._master(d.entry)?.scenes.find((s) => s.id === d.scene);
        if (scene) {
          const entries = {};
          for (const e of scene.entries) entries[e.group ? `group:${e.group}` : `light:${e.light}`] = { ...e };
          this._openDialog({ kind: "scene", entry: d.entry, sceneId: scene.id, name: scene.name,
            transition: scene.transition == null ? "" : scene.transition / 1000,
            transitionEnd: scene.transition_end == null ? "" : scene.transition_end / 1000, entries });
        }
        break;
      }
      case "edit-input": {
        const pack = (this._master(d.entry)?.packs || []).find((p) => p.uid === d.uid);
        const given = pack?.inputs.find((i) => i.input === Number(d.input));
        if (given) {
          this._openDialog({ kind: "input", entry: d.entry, uid: d.uid, input: given.input, name: given.name || "",
            mode: given.mode, action: { ...given.action }, action_off: { ...given.action_off } });
        }
        break;
      }
      case "save-input":
        this._saveInput();
        break;
      case "recall-scene":
        this._hass
          .callService("scene", "turn_on", { entity_id: d.entity })
          .catch((err) => this._toast(err.message || String(err)));
        break;
      case "scene-now": {
        const master = this._master(this._dialog.entry);
        for (const key of Object.keys(this._dialog.entries)) this._dialog.entries[key] = this._sceneEntryNow(master, key);
        this._renderDialog();
        break;
      }
      case "save-scene":
        this._saveScene();
        break;
      case "delete-scene":
        this._deleteScene();
        break;
      case "save-cct":
        this._saveCct();
        break;
      case "confirm-pairs":
        this._setPairs();
        break;
      case "pair-app":
        this._openWindow(d.entry);
        break;
      case "cancel-pairing":
        this._closeWindow(d.entry);
        break;
      case "remote-pair":
        this._remoteCall(d.entry, "netroni/remote_open_pairing");
        break;
      case "remote-cancel":
        this._remoteCall(d.entry, "netroni/remote_close_pairing");
        break;
      case "remote-revoke":
        if (confirm(`Remove ${d.name}? It can no longer control this XP-Master until it is paired again.`)) {
          this._remoteCall(d.entry, "netroni/remote_revoke", { client_id: d.client });
        }
        break;
      case "update-channel":
        this._setChannel(d.entry, d.channel);
        break;
      case "mqtt-save":
        this._saveMqtt(d.entry);
        break;
      case "circadian-save":
        this._saveCircadian(d.entry);
        break;
      case "circadian-tab":
        this._tab = "circadian";
        this._renderMain();
        this._loadCircadian(true);
        break;
      case "knx-save":
        this._saveKnx(d.entry);
        break;
      case "knx-scan":
        this._scanKnx(d.entry);
        break;
      case "knx-pick":
        this._pickKnxGateway(d.entry, d.index);
        break;
      case "knx-addresses-edit":
        this._knxEdit = d.key ? `${d.entry}|${d.key}` : null;
        this._renderMain();
        break;
      case "knx-fill":
        this._fillKnx(d.entry);
        break;
      case "knx-main-step": {
        const tool = this._knxTool[d.entry];
        if (!tool) break;
        const now = Number.isInteger(tool.main) ? tool.main : 1;
        tool.main = Math.min(31, Math.max(0, now + Number(d.dir)));
        this._renderMain();
        break;
      }
      case "knx-clear":
        this._clearKnx(d.entry);
        break;
      case "knx-scene-address":
        this._saveKnxSceneAddress(d.entry);
        break;
      case "knx-all":
        this._setKnxAllOn(d.entry, d.kind, !!d.on);
        break;
      case "knx-populate":
        this._populateKnx(d.entry, d.kind, d.id);
        break;
      case "knx-addresses-save":
        this._saveKnxAddresses(d.entry, d.kind, d.id);
        break;
      case "knx-dev-new":
        this._knxDevOpen(d.entry, null);
        break;
      case "knx-dev-edit":
        this._knxDevOpen(d.entry, d.uid);
        break;
      case "knx-dev-cancel":
        this._knxDev = null;
        this._renderMain();
        break;
      case "knx-dev-add-channel":
        this._knxDevAddChannel();
        break;
      case "knx-dev-drop-channel":
        this._knxDevDropChannel(Number(d.index));
        break;
      case "knx-dev-save":
        this._knxDevSave();
        break;
      case "knx-addresses-clear":
        this._saveKnxAddresses(d.entry, d.kind, d.id, true);
        break;
      case "control-save":
        this._saveControl(d.entry);
        break;
      case "rs485-use":
        this._rs485Draft[d.entry] = { ...this._rs485Pairs(d.entry), [d.pair]: d.use };
        this._renderMain();
        break;
      case "rs485-discard":
        delete this._rs485Draft[d.entry];
        this._renderMain();
        break;
      case "rs485-save":
        this._saveRs485(d.entry);
        break;
      case "control-clear-password":
        this._setControl(d.entry, { password: "" }).then((ok) => ok && this._toast("Control systems password removed"));
        break;
      case "mqtt-clear-password":
        this._setMqtt(d.entry, { password: "" }).then((ok) => ok && this._toast("MQTT password removed"));
        break;
      case "artnet-universe": {
        const status = this._artnet[d.entry];
        this._openDialog({ kind: "universe", protocol: "artnet", entry: d.entry, value: status?.port_address ?? 1 });
        break;
      }
      case "sacn-universe": {
        const status = this._sacn[d.entry];
        this._openDialog({ kind: "universe", protocol: "sacn", entry: d.entry, value: status?.universe ?? 1 });
        break;
      }
      case "save-universe":
        this._saveUniverse();
        break;
      case "curve": {
        const mini = this._mini(d.entry, d.uid);
        this._openDialog({ kind: "curve", entry: d.entry, uid: d.uid, curve: mini?.dimming_curve ?? 6 });
        break;
      }
      case "save-curve":
        this._saveCurve();
        break;
      case "xpoe-add-login": {
        const found = (this._master(d.entry)?.xpoe_found || []).find((f) => f.mac === d.mac);
        this._openDialog({ kind: "xpoe-add", entry: d.entry, mac: d.mac, host: found?.host || macText(d.mac), username: "" });
        break;
      }
      case "xpoe-add-address":
        this._openDialog({ kind: "xpoe-add", entry: d.entry, address: "", username: "" });
        break;
      case "xpoe-add-again":
        this._xpoeAddAgain(d.entry, d.mac);
        break;
      case "confirm-xpoe-add":
        this._xpoeAdd();
        break;
      case "xpoe-trust":
        this._openDialog({ kind: "xpoe-trust", entry: d.entry, uid: d.uid });
        break;
      case "confirm-xpoe-trust":
        this._xpoeTrust();
        break;
      case "xpoe-login":
        this._openDialog({ kind: "xpoe-login", entry: d.entry, uid: d.uid, username: "" });
        break;
      case "confirm-xpoe-login":
        this._xpoeLogin();
        break;
      case "xpoe-ports":
        this._xpoePorts(d.entry, d.uid);
        break;
      case "xpoe-open-page":
        if (this._dialog?.kind === "xpoe-ports" && this._dialog.ports?.web_url) window.open(this._dialog.ports.web_url, "_blank", "noopener,noreferrer");
        break;
      case "scrim":
        if (ev.target === el) this._closeDialog();
        break;
      case "close-dialog":
        this._closeDialog();
        break;
    }
  }

  _onChange(ev) {
    const el = ev.target;
    if (this._dialog?.kind === "input") {
      const d = this._dialog;
      if (el.name === "input-mode") {
        d.name = this.shadowRoot.getElementById("input-name")?.value ?? d.name;
        d.mode = el.value;
        this._renderDialog();
        return;
      }
      const which = { "input-action": "action", "input-action-off": "action_off" }[el.dataset?.action];
      if (which) {
        d.name = this.shadowRoot.getElementById("input-name")?.value ?? d.name;
        d[which] = this._actionFromValue(el.value, d[which]);
        this._renderDialog();
        return;
      }
    }
    if (el.name === "dmx-res" && this._dialog?.kind === "dmx") {
      this._pickDmxResolution(Number(el.value));
      return;
    }
    if (this._dialog?.kind === "scene") {
      const d = this._dialog;
      const key = el.dataset?.key;
      if (el.dataset?.action === "scene-member") {
        if (el.checked) d.entries[key] = this._sceneEntryNow(this._master(d.entry), key);
        else delete d.entries[key];
        this._renderDialog();
        return;
      }
      if (el.dataset?.action === "scene-on" && d.entries[key]) {
        d.entries[key].on = el.checked;
        return;
      }
      if (el.dataset?.action === "scene-brightness" && d.entries[key]) {
        d.entries[key].brightness = Math.max(1, Math.min(255, Number(el.value)));
        d.entries[key].on = true; // setting a brightness means on, as for a light
        this._renderDialog();
        return;
      }
      if (el.dataset?.action === "scene-kelvin" && d.entries[key]) {
        d.entries[key].kelvin = Math.round(Number(el.value)) || undefined;
        return;
      }
    }
    if (el.dataset?.action === "dim") {
      const brightness = Math.max(1, Math.min(255, Number(el.value)));
      this._hass
        .callService("light", "turn_on", { entity_id: el.dataset.entity, brightness })
        .catch((err) => this._toast(err.message || String(err)));
      return;
    }
    if (el.dataset?.action === "member") {
      if (!this._dialog) return;
      const id = el.dataset.light;
      this._dialog.members = el.checked ? [...this._dialog.members, id] : this._dialog.members.filter((m) => m !== id);
      if (!this._dialog.areaTouched) {
        this._dialog.areaId = this._commonArea(this._dialog.entry, this._dialog.members);
        const select = this.shadowRoot.getElementById("group-area");
        if (select) select.value = this._dialog.areaId || "";
      }
      return;
    }
    if (el.id === "group-hide") {
      this._dialog.hideMembers = el.checked;
      return;
    }
    if (el.id === "group-area") {
      this._dialog.areaId = el.value || null;
      this._dialog.areaTouched = true;
      return;
    }
    if (el.id === "cct-preset") {
      const preset = CCT_PRESETS[Number(el.value)];
      if (preset) {
        this._dialog.warm = preset.range[0];
        this._dialog.cool = preset.range[1];
      }
      this._dialog.custom = !preset;
      this._renderDialog();
      return;
    }
    if (el.dataset?.action === "dmx-unit") {
      this._dmxPct = el.value === "pct";
      this._updateDmx();
      return;
    }
    if (el.dataset?.action === "knx-replace") {
      const tool = this._knxTool[el.dataset.entry];
      if (tool) tool.replace = el.checked;
      this._renderMain();
      return;
    }
    if (el.dataset?.action === "knx-connection") {
      const field = this.shadowRoot.getElementById(`knx-gateway-${el.dataset.entry}`)?.closest(".knx-gateway-field");
      if (field) field.hidden = !el.value.startsWith("tunneling");
      return;
    }
    if (el.dataset?.action === "knx-enabled") {
      this._setKnx(el.dataset.entry, { enabled: el.checked });
    }
    if (el.dataset?.action === "knx-thing-on") {
      this._setKnxThingOn(el.dataset.entry, el.dataset.kind, el.dataset.id, el.checked);
      return;
    }
    if (el.dataset?.action === "control-enabled") {
      this._setControl(el.dataset.entry, { enabled: el.checked });
    }
    if (el.dataset?.action === "mqtt-enabled") {
      this._setMqtt(el.dataset.entry, { enabled: el.checked });
      return;
    }
    if (el.dataset?.action === "artnet-enabled" || el.dataset?.action === "artnet-pro") {
      const field = el.dataset.action === "artnet-enabled" ? "enabled" : "pro_mode";
      this._setArtnet(el.dataset.entry, { [field]: el.checked });
      return;
    }
    if (el.dataset?.action === "relay-enabled") {
      this._setRelay(el.dataset.entry, el.checked);
      return;
    }
    if (el.dataset?.action === "circadian-enabled") {
      this._setCircadian(el.dataset.entry, { enabled: el.checked });
      return;
    }
    if (el.dataset?.action === "sacn-enabled") {
      this._setSacn(el.dataset.entry, { enabled: el.checked });
      return;
    }
    if (el.name === "curve" && this._dialog?.kind === "curve") {
      this._dialog.curve = Number(el.value);
      return;
    }
    if (el.dataset?.action !== "tw") return;
    const make = el.checked;
    el.checked = !make; // only the confirmed change counts
    this._openDialog({ kind: "pairs", entry: el.dataset.entry, uid: el.dataset.uid, port: Number(el.dataset.port), make });
  }

  async _call(msg) {
    try {
      return await this._hass.callWS(msg);
    } catch (err) {
      this._toast(err.message || String(err));
      throw err;
    }
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }

  async _identify(entry, uid, port) {
    try {
      await this._call({ type: "netroni/identify", entry_id: entry, uid, port });
      this._toast(`Port ${port}A and ${port}B are flashing`);
    } catch {}
  }

  _openEdit(entry, light, identified) {
    this._openDialog({ kind: "edit", entry, light, identified });
    requestAnimationFrame(() => this.shadowRoot.getElementById("light-name")?.focus());
  }

  async _saveLight() {
    const { light } = this._dialog;
    const name = this.shadowRoot.getElementById("light-name").value;
    const area = this.shadowRoot.getElementById("light-area").value || null;
    const { entry } = this._dialog;
    const chosen = this._chosenProfile();
    await this._run(async () => {
      await this._call({ type: "netroni/update_light", entity_id: light.entity_id, name, area_id: area });
      await this._applyProfileChoice(entry, light.id, chosen);
    });
  }

  async _saveGroup() {
    const d = this._dialog;
    const name = (this.shadowRoot.getElementById("group-name")?.value || "").trim();
    if (!name) {
      this._toast("Give the group a name");
      return;
    }
    d.name = name;
    const msg = { type: "netroni/group_save", entry_id: d.entry, name, members: d.members, area_id: d.areaId || null, hide_members: d.hideMembers !== false };
    if (d.groupId) msg.group_id = d.groupId;
    await this._run(() => this._call(msg));
  }

  async _saveScene() {
    const d = this._dialog;
    const name = (this.shadowRoot.getElementById("scene-name")?.value || "").trim();
    if (!name) {
      this._toast("Give the scene a name");
      return;
    }
    d.name = name;
    const seconds = (id) => {
      const text = this.shadowRoot.getElementById(id)?.value.trim();
      return text ? Number(text) : null; // empty: at once
    };
    const transition = seconds("scene-start"), transitionEnd = seconds("scene-end");
    if ([transition, transitionEnd].some((s) => s != null && !(s >= 0 && s <= 600))) {
      this._toast("A transition is 0 to 600 seconds");
      return;
    }
    const entries = Object.values(d.entries).map((e) => {
      const out = { on: !!e.on, brightness: e.brightness || 255 };
      if (e.group) out.group = e.group;
      else out.light = e.light;
      if (e.kelvin) out.kelvin = e.kelvin;
      return out;
    });
    const msg = { type: "netroni/scene_save", entry_id: d.entry, name, transition, transition_end: transitionEnd, entries };
    if (d.sceneId) msg.scene_id = d.sceneId;
    await this._run(() => this._call(msg));
  }

  async _deleteScene() {
    const d = this._dialog;
    if (!d.confirmDelete) {
      d.confirmDelete = true; // second click deletes
      this._renderDialog();
      return;
    }
    await this._run(() => this._call({ type: "netroni/scene_delete", entry_id: d.entry, scene_id: d.sceneId }));
  }

  /** The area all these lights share (their own or their XP-Mini's), or null. */
  _commonArea(entry, members) {
    const lights = (this._master(entry)?.lights || []).filter((l) => members.includes(l.id));
    const areas = new Set(lights.map((l) => l.area_id || null));
    return lights.length && areas.size === 1 ? [...areas][0] : null;
  }

  async _deleteGroup() {
    const d = this._dialog;
    if (!d.confirmDelete) {
      d.confirmDelete = true; // second click deletes
      this._renderDialog();
      return;
    }
    await this._run(() => this._call({ type: "netroni/group_delete", entry_id: d.entry, group_id: d.groupId }));
  }

  _cctInputs() {
    const warm = Number(this.shadowRoot.getElementById("cct-warm")?.value);
    const cool = Number(this.shadowRoot.getElementById("cct-cool")?.value);
    const valid = Number.isInteger(warm) && Number.isInteger(cool) && warm >= 1000 && cool <= 10000 && cool - warm >= 100;
    return { warm, cool, valid };
  }

  /** A light's circadian profile choice: its own profile, none, or its group's. Colour-only profiles only
   * for tunable white: a dimmable light takes only a profile's dimming. "" without circadian here. */
  _profileChoice(entry, lightId, kind, picked = null) {
    const st = this._circadian[entry];
    if (!st || st.failed || !lightId) return "";
    // A light of an X-PoE switch can't follow a profile yet: the XP-Master would refuse it.
    const itsMini = this._mini(entry, this._master(entry)?.lights.find((l) => l.id === lightId)?.mini_uid);
    if (!can(itsMini, "circadian")) return "";
    const profiles = st.profiles || [];
    const own = profiles.find((p) => (p.lights || []).includes(lightId));
    const follows = this._follows(entry, lightId, true);
    const viaGroup = follows && !own ? ` It follows ${esc(follows.name)} with its group.` : "";
    const fits = profiles.filter((p) => p.dimming || kind === "tunable_white");
    const what = kind === "tunable_white" ? "colour temperature and brightness" : "brightness (a profile's dimming)";
    return `
        <div class="set-row">
          <div class="grow"><div>Circadian profile</div><div class="sub">The XP-Master changes its ${what} through the day.${viaGroup}
            ${st.enabled ? "" : "Circadian lighting is off: turn it on in Settings."}
            ${fits.length ? "" : kind === "tunable_white" ? "No profile yet: make one in the Circadian tab." : "No profile with a dimming curve yet."}</div></div>
          <select id="light-profile" ${this._busy || !this._admin ? "disabled" : ""}>
            <option value="">${viaGroup ? "Its group's" : "None"}</option>
            ${fits.map((p) => `<option value="${esc(p.id)}" ${(picked ?? own?.id) === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          </select>
        </div>`;
  }

  /** The profile picked in the open dialog; null without the choice. Read it before _run: its busy
   * re-render rebuilds the dialog. */
  _chosenProfile() {
    return this.shadowRoot.getElementById("light-profile")?.value ?? null;
  }

  /** The profile chosen in a dialog, if it changed: off its own profile first (a light follows one at most). */
  async _applyProfileChoice(entry, lightId, chosen) {
    const st = this._circadian[entry];
    if (chosen == null || !st || st.failed) return;
    const own = (st.profiles || []).find((p) => (p.lights || []).includes(lightId));
    if (chosen === (own?.id || "")) return;
    const strip = ({ kelvin, brightness, following, ...profile }) => profile;
    let status = st;
    if (own) {
      status = await this._call({ type: "netroni/circadian_profile_set", entry_id: entry,
        profile: { ...strip(own), lights: own.lights.filter((id) => id !== lightId) } });
    }
    const target = (status.profiles || []).find((p) => p.id === chosen);
    if (target) {
      status = await this._call({ type: "netroni/circadian_profile_set", entry_id: entry,
        profile: { ...strip(target), lights: [...target.lights, lightId] } });
    }
    this._circadian[entry] = { ...status, places: st.places, home_name: st.home_name };
  }

  async _saveCct() {
    const { entry, uid, port } = this._dialog;
    const { warm, cool, valid } = this._cctInputs();
    if (!valid) {
      this._toast("Warm must be at least 100 K below cool, both between 1000 and 10000 K");
      return;
    }
    const { light } = this._dialog;
    const chosen = this._chosenProfile();
    await this._run(async () => {
      await this._call({ type: "netroni/set_cct_range", entry_id: entry, uid, port, warm, cool });
      await this._applyProfileChoice(entry, light, chosen);
    });
  }

  async _setPairs() {
    const { entry, uid, port, make } = this._dialog;
    const mini = this._mini(entry, uid);
    const pairs = new Set(mini.pairs);
    if (make) pairs.add(port);
    else pairs.delete(port);
    await this._run(() => this._call({ type: "netroni/set_pairs", entry_id: entry, uid, pairs: [...pairs] }));
  }

  _pack(entry, uid) {
    return (this._master(entry)?.packs || []).find((p) => p.uid === uid);
  }

  /** The X-Pack's firmware update offered, from its update entity: the version, or null. */
  _packUpdate(pack) {
    const st = pack?.firmware_entity ? this._hass?.states[pack.firmware_entity] : null;
    return st && st.state === "on" ? st.attributes.latest_version || null : null;
  }

  async _renamePack() {
    const { entry, uid } = this._dialog;
    const name = this.shadowRoot.getElementById("pack-name")?.value.trim() ?? "";
    await this._run(() => this._call({ type: "netroni/pack_rename", entry_id: entry, uid, name }));
  }

  async _removePack() {
    const { entry, uid } = this._dialog;
    await this._run(() => this._call({ type: "netroni/pack_remove", entry_id: entry, uid }));
  }

  async _removeMini() {
    const { entry, uid } = this._dialog;
    await this._run(() => this._call({ type: "netroni/remove_mini", entry_id: entry, uid }));
  }

  // --- X-PoE switches ---------------------------------------------------------------------
  // A login typed here goes to the XP-Master in the one command. The password is never kept in the
  // dialog's state and never drawn again: if the switch refuses it, the field comes back empty.

  /** The login as typed in the open dialog (empty fields left out); the username is kept for a retry. */
  _xpoeTyped(d) {
    d.username = (this.shadowRoot.getElementById("xpoe-username")?.value || "").trim();
    const password = this.shadowRoot.getElementById("xpoe-password")?.value || "";
    const login = {};
    if (d.username) login.username = d.username;
    if (password) login.password = password;
    return login;
  }

  async _xpoeAdd() {
    const d = this._dialog;
    const msg = { type: "netroni/xpoe_add", entry_id: d.entry };
    if (d.mac) msg.mac = d.mac;
    else {
      d.address = (this.shadowRoot.getElementById("xpoe-address")?.value || "").trim();
      if (!d.address) {
        this._toast("Enter the switch's IP address or network name.");
        return;
      }
      msg.address = d.address;
    }
    const login = this._xpoeTyped(d);
    if (d.mac && !login.username && !login.password) {
      this._toast("Enter the switch's username and password.");
      return;
    }
    await this._run(async () => {
      const result = await this._call({ ...msg, ...login });
      this._toast(`${result?.name || "The switch"} was added. It is shown in the Overview.`);
    });
  }

  async _xpoeAddAgain(entry, mac) {
    try {
      const result = await this._call({ type: "netroni/xpoe_add", entry_id: entry, mac });
      this._toast(`${result?.name || "The switch"} was added again.`);
    } catch {}
  }

  async _xpoeTrust() {
    const { entry, uid } = this._dialog;
    const name = this._miniName(this._master(entry), uid);
    await this._run(async () => {
      const result = await this._call({ type: "netroni/xpoe_trust", entry_id: entry, uid });
      this._toast(result?.online ? `${name} is back online.` : `The new certificate of ${name} is trusted. It will be back in a moment.`);
    });
  }

  async _xpoeLogin() {
    const d = this._dialog;
    const name = this._miniName(this._master(d.entry), d.uid);
    const login = this._xpoeTyped(d);
    await this._run(async () => {
      const result = await this._call({ type: "netroni/xpoe_login", entry_id: d.entry, uid: d.uid, ...login });
      this._toast(result?.online ? `${name} is connected again.` : `The login was accepted. ${name} will be back in a moment.`);
    });
  }

  /** A switch's port settings, read from it when the dialog opens (read only: nothing is written to it). */
  async _xpoePorts(entry, uid) {
    const dialog = { kind: "xpoe-ports", entry, uid, ports: null, failed: null };
    this._openDialog(dialog);
    try {
      dialog.ports = await this._hass.callWS({ type: "netroni/xpoe_ports", entry_id: entry, uid });
    } catch (err) {
      dialog.failed = err.message || String(err);
    }
    if (this._dialog === dialog) this._renderDialog();
  }

  /** The port settings dialog's body: per port, both channels' load type, output range, power-on and load detection. */
  _xpoePortsBody(d) {
    const master = this._master(d.entry);
    const mini = this._mini(d.entry, d.uid);
    if (d.failed) return `<p>The settings could not be read from the switch.</p><p class="sub">${esc(d.failed)}</p>`;
    if (!d.ports) return `<p class="sub">Reading the settings from the switch…</p>`;
    const none = "—";
    const word = (text) => (text ? esc(text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, " ")) : none);
    const powerOn = (value) => ({ on: "On", off: "Off" })[value] || word(value);
    const detection = (value) => ({ none: "No load", ok: "Load found" })[value] || word(value);
    const range = (c) => (c?.min_out != null && c?.max_out != null ? `${esc(c.min_out)}–${esc(c.max_out)} %` : none);
    const channels = d.ports.channels || [];
    const lightName = (id) => {
      const light = (master?.lights || []).find((l) => l.id === id);
      return light ? esc(light.name || light.default_name) : "";
    };
    const ports = Array.from({ length: master?.ports_per_mini || 8 }, (_, i) => i + 1).map((port) => {
      const a = channels.find((c) => c.port === port && c.side === "a");
      const b = channels.find((c) => c.port === port && c.side === "b");
      const tunable = (mini?.pairs || []).includes(port);
      const names = tunable ? lightName(a?.light_id) : [a, b].map((c) => lightName(c?.light_id)).filter(Boolean).join(" · ");
      const row = (label, value) => `<tr><th scope="row">${label}</th><td>${value(a)}</td><td>${value(b)}</td></tr>`;
      return `
        <div class="xpoe-port">
          <div class="xpoe-port-head"><b>Port ${port}${tunable ? "T" : ""}</b>${names ? `<span class="sub">${names}</span>` : ""}</div>
          <table class="xpoe-table">
            <thead><tr><th></th><th scope="col">${tunable ? "A (warm)" : "A"}</th><th scope="col">${tunable ? "B (cool)" : "B"}</th></tr></thead>
            <tbody>
              ${row("Load type", (c) => (c?.load_type ? esc(c.load_type) : none))}
              ${row("Output range", range)}
              ${row("At power-on", (c) => powerOn(c?.power_on))}
              ${row("Load detection", (c) => detection(c?.detection))}
            </tbody>
          </table>
        </div>`;
    }).join("");
    const page = d.ports.web_url
      ? `<p class="sub">The settings page uses the switch's own security certificate, so the browser may show a warning before it opens.</p>`
      : "";
    return `<div class="xpoe-ports">${ports}</div>
      <p class="sub">These settings are read from the switch. To change them, use the switch's settings page.</p>${page}`;
  }

  /** The username and password fields of a switch's login. The password field always starts empty. */
  _xpoeLoginFields(d) {
    const lock = this._busy ? "disabled" : "";
    return `<div class="field-row">
        <label class="field"><span>Username</span>
          <input id="xpoe-username" type="text" maxlength="200" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(d.username || "")}" ${lock}></label>
        <label class="field"><span>Password</span>
          <input id="xpoe-password" type="password" maxlength="200" autocomplete="new-password" value="" ${lock}></label>
      </div>`;
  }

  async _restartMini(entry, uid) {
    try {
      await this._call({ type: "netroni/restart_mini", entry_id: entry, uid });
      this._toast(`${this._miniName(this._master(entry), uid)} is restarting`);
    } catch {}
  }

  async _resetMini() {
    const { entry, uid } = this._dialog;
    const name = this._miniName(this._master(entry), uid);
    await this._run(async () => {
      const result = await this._call({ type: "netroni/factory_reset_mini", entry_id: entry, uid });
      this._toast(result?.found_again ? `${name} was reset: back as a new XP-Mini at DMX ${result.dmx_start}` : `${name} was reset`);
    });
  }

  /** The DMX dialog's start and resolution: {ok, changed, text} for the line under the field. */
  _dmxCheck() {
    const { entry, uid, start, resolution } = this._dialog;
    const master = this._master(entry);
    const mini = this._mini(entry, uid);
    const last = 513 - dmxSize(resolution);
    if (!Number.isInteger(start) || start < 1 || start > last) {
      return { ok: false, text: `The start must be 1–${last} at ${resolution}-bit.` };
    }
    const end = start + dmxSize(resolution);
    const other = (master?.minis || []).find(
      (m) => m.uid !== uid && m.dmx_start && start < m.dmx_start + dmxSize(m.dmx_resolution) && m.dmx_start < end
    );
    if (other) {
      return { ok: false, text: `Channels ${dmxRange(start, resolution)} overlap ${esc(other.name)} (${dmxRange(other.dmx_start, other.dmx_resolution)}).` };
    }
    const changed = start !== mini?.dmx_start || resolution !== (mini?.dmx_resolution || 8);
    return { ok: true, changed, text: changed ? `Channels ${dmxRange(start, resolution)}: free.` : "Its current channels." };
  }

  _showDmxCheck() {
    const check = this._dmxCheck();
    const line = this.shadowRoot.getElementById("dmx-check");
    if (line) {
      line.innerHTML = check.text;
      line.classList.toggle("bad-text", !check.ok);
    }
    const save = this.shadowRoot.getElementById("dmx-save");
    if (save) save.disabled = this._busy || !check.ok || !check.changed;
  }

  /** Another resolution: keep the start where the block still fits, else the XP-Master's suggestion. */
  async _pickDmxResolution(resolution) {
    const d = this._dialog;
    d.resolution = resolution;
    try {
      const suggestion = await this._hass.callWS({ type: "netroni/suggest_dmx", entry_id: d.entry, uid: d.uid, resolution });
      if (this._dialog !== d) return;
      if (suggestion.start == null) d.full = true;
      else if (suggestion.moves || this._dmxCheck().ok === false) d.start = suggestion.start;
    } catch {
      // an XP-Master without suggest_dmx: the check line says what doesn't fit
    }
    this._renderDialog();
  }

  async _setDmx() {
    const { entry, uid, start, resolution } = this._dialog;
    if (!this._dmxCheck().changed) return;
    const name = this._miniName(this._master(entry), uid);
    await this._run(async () => {
      await this._call({ type: "netroni/set_dmx", entry_id: entry, uid, start, resolution });
      this._toast(`${name} now uses DMX ${dmxRange(start, resolution)} at ${resolution}-bit`);
    });
  }

  async _replaceMini() {
    const { entry, uid } = this._dialog;
    const unit = this.shadowRoot.getElementById("replace-new")?.value;
    if (!unit) return;
    const name = this._miniName(this._master(entry), uid);
    await this._run(async () => {
      await this._call({ type: "netroni/replace_mini", entry_id: entry, old: uid, new: unit });
      this._toast(`${name} now runs on the new XP-Mini`);
    });
  }

  /** Run a dialog's action; close the dialog when it worked, keep it open (with the error toast) otherwise. */
  async _run(action) {
    this._busy = true;
    this._renderDialog();
    try {
      await action();
      this._busy = false;
      this._closeDialog();
    } catch {
      this._busy = false;
      this._renderDialog();
    }
  }

  /** The XP-Masters, not the XP-Bridges: only an XP-Master has a Matter bridge and sends DMX. */
  get _xpMasters() {
    return (this._data?.masters || []).filter((m) => m.product !== "XP-Bridge");
  }

  async _refreshMatter() {
    for (const master of this._xpMasters) {
      try {
        const status = await this._hass.callWS({ type: "netroni/matter_status", entry_id: master.entry_id });
        this._setMatter(master.entry_id, status);
      } catch (err) {
        this._matter[master.entry_id] = { error: err.message || String(err) };
      }
    }
    if (this._tab === "matter") this._renderMain();
  }

  async _openWindow(entry) {
    this._matter[entry] = { ...this._matter[entry], opening: true };
    this._renderMain();
    try {
      this._setMatter(entry, await this._call({ type: "netroni/matter_open_window", entry_id: entry }));
    } catch {
      this._matter[entry] = { ...this._matter[entry], opening: false };
    }
    this._renderMain();
  }

  async _closeWindow(entry) {
    this._matter[entry] = { ...this._matter[entry], closing: true };
    this._renderMain();
    try {
      await this._call({ type: "netroni/matter_close_window", entry_id: entry });
    } catch {}
    await this._refreshMatter();
  }

  _setMatter(entry, status) {
    this._matter[entry] = status;
    if (status.window_open && status.window_seconds_left != null) {
      this._windowClosesAt[entry] = Date.now() + status.window_seconds_left * 1000;
    } else {
      delete this._windowClosesAt[entry];
    }
  }

  async _refreshRemote() {
    for (const master of this._localMasters()) {
      try {
        this._setRemote(master.entry_id, await this._hass.callWS({ type: "netroni/remote_status", entry_id: master.entry_id }));
      } catch (err) {
        this._remote[master.entry_id] = { error: err.message || String(err) };
      }
      if (!this._xpMasters.includes(master)) continue; // access from outside the home: XP-Masters only
      try {
        this._relay[master.entry_id] = await this._hass.callWS({ type: "netroni/relay_status", entry_id: master.entry_id });
      } catch (err) {
        this._relay[master.entry_id] = { failed: err.message || String(err) };
      }
    }
    if (this._tab === "remote") this._renderMain();
  }

  async _remoteCall(entry, type, fields = {}) {
    this._remote[entry] = { ...this._remote[entry], busy: true };
    this._renderMain();
    try {
      this._setRemote(entry, await this._call({ type, entry_id: entry, ...fields }));
    } catch {
      this._remote[entry] = { ...this._remote[entry], busy: false };
    }
    this._renderMain();
  }

  _setRemote(entry, status) {
    this._remote[entry] = status;
    if (status.pairing) this._remoteClosesAt[entry] = Date.now() + status.pairing.seconds_left * 1000;
    else delete this._remoteClosesAt[entry];
  }

  _updateRemoteCountdowns() {
    for (const [entry, closesAt] of Object.entries(this._remoteClosesAt)) {
      const left = Math.max(0, Math.round((closesAt - Date.now()) / 1000));
      const el = this.shadowRoot.getElementById(`remote-countdown-${entry}`);
      if (el) el.textContent = left ? `The code works for another ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}.` : "The pairing window is closing…";
    }
  }

  // --- the Settings tab ----------------------------------------------------------------------

  async _refreshArtnet() {
    let changed = false;
    for (const master of this._xpMasters) {
      for (const [store, type] of [[this._artnet, "netroni/artnet_status"], [this._sacn, "netroni/sacn_status"], [this._mqtt, "netroni/mqtt_status"], [this._control, "netroni/control_status"], [this._rs485, "netroni/rs485_status"], [this._knx, "netroni/knx_status"], [this._circadian, "netroni/circadian_status"]]) {
        let status;
        try {
          status = await this._hass.callWS({ type, entry_id: master.entry_id });
        } catch (err) {
          status = { failed: err.message || String(err) };
        }
        // frames go up all the time while a sender sends: not a reason to draw again
        const sig = (s) => JSON.stringify({ ...s, frames: undefined });
        if (sig(status) !== sig(store[master.entry_id] || {})) changed = true;
        store[master.entry_id] = status;
      }
    }
    // Not while an MQTT or circadian field is being typed in: drawing again would lose it.
    const typing = this.shadowRoot.activeElement?.closest?.(".mqtt-form, .control-form, .knx-form, .knx-edit, .knx-layout, .knx-scene-address, .knx-dev-form, .circadian-form");
    if (changed && (this._tab === "settings" || this._tab === "installation") && !typing) this._renderMain();
  }

  async _setMqtt(entry, fields) {
    try {
      this._mqtt[entry] = await this._call({ type: "netroni/mqtt_set", entry_id: entry, ...fields });
      return true;
    } catch {
      return false;
    } finally {
      this._renderMain();
    }
  }

  async _saveMqtt(entry) {
    const value = (name) => this.shadowRoot.getElementById(`mqtt-${name}-${entry}`)?.value.trim() ?? "";
    const fields = { server: value("server"), username: value("username"), client_id: value("client"), prefix: value("prefix") };
    const password = this.shadowRoot.getElementById(`mqtt-password-${entry}`)?.value ?? "";
    if (password) fields.password = password; // empty: keep the one set
    if (await this._setMqtt(entry, fields)) this._toast("MQTT settings saved");
  }

  _mqttSection(master) {
    const entry = master.entry_id;
    const status = this._mqtt[entry];
    if (!status) return `<h4>MQTT</h4><div class="empty small">Loading…</div>`;
    if (status.failed) return `<h4>MQTT</h4>${this._banner("warn", "mdi:alert-outline", `MQTT settings could not be read: ${esc(status.failed)}`)}`;
    const lock = this._admin ? "" : "disabled";
    let line = "";
    if (status.enabled) {
      line = status.connected
        ? `Connected to <b>${esc(status.server)}</b> as ${esc(status.client_id_used)}. Topics start with <b>${esc(status.prefix_used)}/</b>.`
        : `Not connected${status.error ? `: ${esc(status.error)}` : ""}. The XP-Master keeps trying in the background; everything else works as usual.`;
    }
    const field = (name, label, value, placeholder = "", type = "text") => `
      <label class="field"><span>${label}</span>
        <input id="mqtt-${name}-${entry}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" ${lock}></label>`;
    return `
      <h4>MQTT</h4>
      <div class="set-row">
        <div class="grow"><div>MQTT</div><div class="sub">Publishes the lights, groups and scenes to an MQTT broker, and takes commands from it, for other systems (Node-RED, a building management system…). Not encrypted yet: use it on a network you trust.</div></div>
        <label class="tw"><input type="checkbox" data-action="mqtt-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock || (status.server ? "" : "disabled title=\"Fill in the server first\"")}><span class="switch"></span></label>
      </div>
      ${line ? `<div class="sub pad">${line}</div>` : ""}
      <div class="mqtt-form">
        <div class="field-row">${field("server", "Server (host or host:port)", status.server, "e.g. 192.168.1.10:1883")}${field("prefix", "Topic prefix", status.prefix, status.prefix_used)}</div>
        <div class="field-row">${field("username", "Username", status.username)}${field("password", "Password", "", status.password_set ? "•••••••• (set; leave empty to keep it)" : "", "password")}</div>
        <div class="field-row">${field("client", "Client ID", status.client_id, status.client_id_used)}<div class="field"></div></div>
        ${this._admin ? `<div class="actions left"><button class="btn" data-action="mqtt-save" data-entry="${entry}">Save</button>
          ${status.password_set ? `<button class="btn secondary" data-action="mqtt-clear-password" data-entry="${entry}">Remove password</button>` : ""}</div>` : ""}
      </div>`;
  }

  async _setKnx(entry, fields) {
    try {
      this._knx[entry] = await this._call({ type: "netroni/knx_set", entry_id: entry, ...fields });
      return true;
    } catch {
      return false;
    } finally {
      this._renderMain();
    }
  }

  async _saveKnx(entry) {
    const value = (name) => this.shadowRoot.getElementById(`knx-${name}-${entry}`)?.value.trim() ?? "";
    const connection = value("connection");
    const fields = { connection, gateway: connection.startsWith("tunneling") ? value("gateway") : "", individual_address: value("address") };
    if (await this._setKnx(entry, fields)) this._toast("KNX settings saved");
  }

  async _saveKnxSceneAddress(entry) {
    const value = this.shadowRoot.getElementById(`knx-scenes-${entry}`)?.value.trim() ?? "";
    if (await this._setKnx(entry, { scene_address: value })) this._toast(value ? "Scene address saved" : "Scene address removed");
  }

  async _scanKnx(entry) {
    this._knxScan[entry] = { scanning: true };
    this._renderMain();
    try {
      const { gateways } = await this._call({ type: "netroni/knx_scan", entry_id: entry });
      this._knxScan[entry] = { gateways };
    } catch (err) {
      this._knxScan[entry] = { failed: err.message || String(err) };
    }
    this._renderMain();
  }

  /** A KNX IP interface found by the search: its address in the form (tunnelling, or routing if that is all it does). */
  _pickKnxGateway(entry, index) {
    const g = this._knxScan[entry]?.gateways?.[Number(index)];
    if (!g) return;
    const set = (name, v) => { const el = this.shadowRoot.getElementById(`knx-${name}-${entry}`); if (el) el.value = v; };
    const connection = g.tunneling_tcp ? "tunneling_tcp" : g.tunneling ? "tunneling" : "routing";
    set("connection", connection);
    const field = this.shadowRoot.getElementById(`knx-gateway-${entry}`)?.closest(".knx-gateway-field");
    if (field) field.hidden = !connection.startsWith("tunneling");
    set("gateway", connection === "routing" ? "" : g.port && g.port !== 3671 ? `${g.address}:${g.port}` : g.address);
    this._toast(`${g.name}: press Save to use it`);
  }

  async _fillKnx(entry) {
    const tool = this._knxTool[entry];
    if (!tool) return;
    const { main, middles, replace } = tool;
    if (!Number.isInteger(main) || main < 0 || main > 31) {
      this._toast("The main group is a number from 0 to 31");
      return;
    }
    const values = Object.values(middles);
    if (values.some((v) => !Number.isInteger(v) || v < 0 || v > 7) || new Set(values).size !== values.length) {
      this._toast("Give each function its own middle group, from 0 to 7");
      return;
    }
    const status = this._knx[entry];
    const count = (st) => ["lights", "groups", "scenes"].reduce((n, k) => n + Object.keys(st?.[k] || {}).length, 0);
    if (replace && count(status) && !confirm("Replace the group addresses of every light, group and scene with this layout? The ones set now are dropped.")) return;
    try {
      this._knx[entry] = await this._call({ type: "netroni/knx_fill", entry_id: entry, main, middles, replace_all: replace });
      const added = count(this._knx[entry]) - (replace ? 0 : count(status));
      this._toast(replace ? `Group addresses set for ${added} lights, groups and scenes`
        : added ? `Group addresses filled in for ${added} more` : "Everything has group addresses already");
      tool.replace = false;
    } catch {}
    this._renderMain();
  }

  async _clearKnx(entry) {
    if (!confirm("Remove every KNX group address? KNX can no longer control these lights until they get addresses again.")) return;
    try {
      this._knx[entry] = await this._call({ type: "netroni/knx_clear", entry_id: entry });
      this._knxEdit = null;
      this._toast("All KNX group addresses removed");
    } catch {}
    this._renderMain();
  }

  /** The addresses the next free number n gives a thing in the layout tool's layout: n is the first one
   * free in every middle group the thing would use (from 1; a scene's 0 is the scene address), and a
   * scene gets the first KNX scene number not taken. null when the layout isn't valid. */
  _knxNext(entry, kind, id) {
    const status = this._knx[entry];
    const tool = (this._knxTool[entry] ||= { main: 1, middles: { ...KNX_LAYOUT }, replace: false });
    const { main, middles } = tool;
    const values = Object.values(middles);
    if (!Number.isInteger(main) || main < 0 || main > 31
      || values.some((v) => !Number.isInteger(v) || v < 0 || v > 7) || new Set(values).size !== values.length) return null;
    const used = new Set();
    const numbers = new Set();
    const add = (a) => { if (typeof a === "string" && a) used.add(knxNumber(a)); };
    for (const k of ["lights", "groups", "scenes"]) {
      for (const [thing, fns] of Object.entries(status?.[k] || {})) {
        if (k === kind && thing === id) continue; // its own: replaced
        for (const [f, a] of Object.entries(fns)) f === "number" ? numbers.add(a) : add(a);
      }
    }
    Object.values(status?.circadian || {}).forEach(add);
    add(status?.scene_address);
    const item = kind === "lights" ? this._master(entry)?.lights?.find((l) => l.id === id) : null;
    const as = { level: "brightness", level_state: "brightness_state" };
    const functions = kind === "scenes" ? ["switch"] : KNX_FUNCTIONS[kind](item);
    const middleOf = (f) => (kind === "scenes" ? middles.scenes : middles[as[f] || f]);
    for (let n = 1; n <= 255; n++) {
      if (functions.some((f) => used.has(knxNumber(`${main}/${middleOf(f)}/${n}`)))) continue;
      const out = Object.fromEntries(functions.map((f) => [f, `${main}/${middleOf(f)}/${n}`]));
      if (kind === "scenes") {
        const number = Array.from({ length: 64 }, (_, i) => i + 1).find((x) => !numbers.has(x));
        if (number) out.number = number;
      }
      return out;
    }
    return null;
  }

  /** Fill in the open form with the next free addresses (kept only with Save). */
  _populateKnx(entry, kind, id) {
    const form = this.shadowRoot.querySelector(`.knx-edit[data-key="${CSS.escape(`${kind}|${id}`)}"]`);
    if (!form) return;
    const next = this._knxNext(entry, kind, id);
    if (!next) {
      this._toast("Check the address layout: a main group from 0 to 31, and each function its own middle group from 0 to 7");
      return;
    }
    form.querySelectorAll("input[data-function]").forEach((el) => {
      if (next[el.dataset.function] !== undefined) el.value = next[el.dataset.function];
    });
  }

  /** A row's switch. Off: its addresses are kept, KNX no longer uses them. On: back in use, or, with no
   * addresses yet, the next free ones in the layout. */
  async _setKnxThingOn(entry, kind, id, on) {
    try {
      if (on && !Object.keys(this._knx[entry]?.[kind]?.[id] || {}).length) {
        const next = this._knxNext(entry, kind, id);
        if (!next) {
          this._toast("Check the address layout: a main group from 0 to 31, and each function its own middle group from 0 to 7");
          this._renderMain();
          return;
        }
        this._knx[entry] = await this._call({ type: "netroni/knx_set_addresses", entry_id: entry, kind, thing: id, addresses: next });
      }
      const isOff = (this._knx[entry]?.off?.[kind] || []).includes(id);
      if (isOff === on) {
        this._knx[entry] = await this._call({ type: "netroni/knx_set_off", entry_id: entry, kind, thing: id, off: !on });
      }
    } catch {}
    this._renderMain();
  }

  /** A section's "All on" / "All off": every light, group or scene of it on KNX, or off (addresses kept),
   * in one knx/set. Things without addresses stay without: Fill in gives them some. */
  async _setKnxAllOn(entry, kind, on) {
    const master = this._master(entry);
    const status = this._knx[entry];
    if (!master || !status) return;
    const ids = (master[kind] || []).map((t) => t.id);
    const off = new Set(status.off?.[kind] || []);
    ids.forEach((id) => (on ? off.delete(id) : off.add(id)));
    const offAll = { ...(status.off || {}), [kind]: [...off].sort() };
    if (await this._setKnx(entry, { off: offAll })) {
      this._toast(on ? `All ${kind} are on KNX` : `All ${kind} are off KNX; their addresses are kept`);
    }
  }

  /** One thing's addresses saved as typed, or (clear) all of them removed: it is then off KNX. */
  async _saveKnxAddresses(entry, kind, id, clear = false) {
    const form = this.shadowRoot.querySelector(`.knx-edit[data-key="${CSS.escape(`${kind}|${id}`)}"]`);
    if (!form) return;
    const addresses = {};
    if (!clear) form.querySelectorAll("input[data-function]").forEach((el) => {
      const v = el.value.trim();
      if (!v) return;
      addresses[el.dataset.function] = el.dataset.function === "number" ? Number(v) : v;
    });
    try {
      this._knx[entry] = await this._call({ type: "netroni/knx_set_addresses", entry_id: entry, kind, thing: id, addresses });
      this._knxEdit = null;
      this._toast(clear ? "KNX addresses cleared" : "KNX addresses saved");
    } catch {}
    this._renderMain();
  }

  /** KNX: the XP-Master on a KNX installation through its KNX IP interface (xp-master docs/knx.md). */
  _knxSection(master) {
    const entry = master.entry_id;
    const status = this._knx[entry];
    if (!status) return `<h4>KNX</h4><div class="empty small">Loading…</div>`;
    if (status.failed) return `<h4>KNX</h4>${this._banner("warn", "mdi:alert-outline", `KNX settings could not be read: ${esc(status.failed)}`)}`;
    const lock = this._admin ? "" : "disabled";
    let line = "";
    if (status.enabled) {
      line = status.connected
        ? `Connected${status.gateway_used ? ` to <b>${esc(status.gateway_used)}</b>` : ""} as <b>${esc(status.individual_address_used || "?")}</b>. ${status.telegrams_in} telegrams in, ${status.telegrams_out} out.`
        : `Not connected${status.error ? `: ${esc(status.error)}` : ""}. The XP-Master keeps trying in the background.`;
    }
    const option = (v, label) => `<option value="${v}" ${status.connection === v ? "selected" : ""}>${label}</option>`;
    const scan = this._knxScan[entry];
    let found = "";
    if (scan?.scanning) found = `<div class="sub pad">Searching…</div>`;
    else if (scan?.failed) found = `<div class="sub pad">Search failed: ${esc(scan.failed)}</div>`;
    else if (scan?.gateways) {
      found = scan.gateways.length
        ? `<div class="knx-found">${scan.gateways.map((g, i) => `
            <div class="set-row"><div class="grow"><div>${esc(g.name)}</div>
              <div class="sub">${esc(g.address)} · ${[g.tunneling_tcp || g.tunneling ? "tunnelling" : "", g.routing ? "routing" : "", g.secure ? "secure" : ""].filter(Boolean).join(", ")}${g.individual_address ? ` · ${esc(g.individual_address)}` : ""}</div></div>
              ${this._admin ? `<button class="btn secondary small" data-action="knx-pick" data-entry="${entry}" data-index="${i}">Use</button>` : ""}</div>`).join("")}</div>`
        : `<div class="sub pad">No KNX IP interface or router answered. Enter its address below.</div>`;
    }
    return `
      <h4>KNX</h4>
      <div class="set-row">
        <div class="grow"><div>KNX</div><div class="sub">Lets KNX wall switches, presence sensors and visualisations control the lights, groups and scenes, and shows their state on KNX. Connects through the building's KNX IP interface or router.</div></div>
        <label class="tw"><input type="checkbox" data-action="knx-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
      </div>
      ${line ? `<div class="sub pad">${line}</div>` : ""}
      <div class="knx-form">
        ${this._admin ? `<div class="actions left"><button class="btn secondary" data-action="knx-scan" data-entry="${entry}" ${scan?.scanning ? "disabled" : ""}>Search the network</button></div>` : ""}
        ${found}
        <div class="field-row">
          <label class="field"><span>Connection</span><select id="knx-connection-${entry}" data-action="knx-connection" data-entry="${entry}" ${lock}>
            ${option("automatic", "Automatic (the first one found)")}${option("tunneling", "Tunnelling (UDP)")}${option("tunneling_tcp", "Tunnelling (TCP)")}${option("routing", "Routing (multicast)")}
          </select></label>
          <label class="field knx-gateway-field" ${status.connection.startsWith("tunneling") ? "" : "hidden"}><span>KNX IP interface</span>
            <input id="knx-gateway-${entry}" value="${esc(status.gateway)}" placeholder="e.g. 192.168.1.30" autocomplete="off" ${lock}></label>
          <label class="field"><span>Individual address on KNX (optional)</span>
            <input id="knx-address-${entry}" value="${esc(status.individual_address)}" placeholder="e.g. 1.1.250" autocomplete="off" ${lock}></label>
        </div>
        <div class="knx-help"><ha-icon icon="mdi:information-outline"></ha-icon>
          <div><b>Individual address:</b> the XP-Master's own address on the KNX bus, like 1.1.250. With tunnelling, leave it empty and the interface picks one; fill it in only if the ETS project reserves a tunnel for the XP-Master. With routing, give it a free address on the line.</div></div>
        ${this._admin ? `<div class="actions left"><button class="btn" data-action="knx-save" data-entry="${entry}">Save</button></div>` : ""}
      </div>
      ${this._knxActuators(master, status)}
      ${this._knxAddresses(master, status)}`;
  }

  /** The group addresses of each light, group and scene, and circadian, with the layout tool on top. */
  _knxAddresses(master, status) {
    const entry = master.entry_id;
    const key = `open:${entry}/knx-addresses`;
    const open = this._collapsed.has(key);
    const actuatorUids = new Set((master.minis || []).filter(isKnx).map((m) => m.uid));
    master = { ...master, lights: (master.lights || []).filter((l) => !actuatorUids.has(l.mini_uid)) }; // on KNX themselves
    const total = (master.lights || []).length + (master.groups || []).length + (master.scenes || []).length;
    const done = ["lights", "groups", "scenes"].reduce((n, k) => n + Object.keys(status[k] || {}).filter((id) => !(status.off?.[k] || []).includes(id)).length, 0);
    const head = `
      <div class="fold-head fold knx-head" data-action="collapse" data-key="${esc(key)}" role="button" aria-expanded="${open}">
        <ha-icon class="fold-chevron" icon="${open ? "mdi:chevron-down" : "mdi:chevron-right"}"></ha-icon>
        <div class="grow"><div class="fold-title">Group addresses</div>
          <div class="sub">${done ? `${done} of ${total} on KNX` : "None yet"}</div></div>
        <div class="knx-meter" aria-hidden="true"><span style="width:${total ? Math.round((done / total) * 100) : 0}%"></span></div>
      </div>`;
    if (!open) return `<div class="knx-table">${head}</div>`;
    // "All on" / "All off" of a section: every light, group or scene of it on KNX or off (addresses kept)
    const allButtons = (kind, ids) => {
      if (!this._admin || ids.length < 2) return "";
      const off = new Set(status.off?.[kind] || []);
      const anyOff = ids.some((id) => off.has(id));
      const anyOn = ids.some((id) => !off.has(id));
      return `<div class="knx-all">
        <button class="btn secondary small" data-action="knx-all" data-entry="${entry}" data-kind="${kind}" data-on="1" ${anyOff ? "" : "disabled"}>All on</button>
        <button class="btn secondary small" data-action="knx-all" data-entry="${entry}" data-kind="${kind}" data-on="" ${anyOn ? "" : "disabled"}>All off</button></div>`;
    };
    const section = (title, icon, rows, kind, ids) => (rows.length ? `
      <div class="knx-group-title">${icon === "sun" ? sunSvg("") : `<ha-icon icon="${icon}"></ha-icon>`}${title}<span>${rows.length}</span>${kind ? allButtons(kind, ids) : ""}</div>
      <div class="knx-list">${rows.join("")}</div>` : "");
    const lights = (master.lights || []).map((l) => this._knxRow(master, status, "lights", l.id, l.name || l.default_name,
      `${this._miniName(master, l.mini_uid)} · ${l.key.replace("port", "").toUpperCase()}`, l,
      l.kind === "tunable_white" ? "mdi:lightbulb-auto-outline" : "mdi:lightbulb-outline"));
    const groups = (master.groups || []).map((g) => this._knxRow(master, status, "groups", g.id, g.name,
      `${g.members?.length ?? 0} light${g.members?.length === 1 ? "" : "s"}`, g, "mdi:lightbulb-group-outline"));
    const scenes = (master.scenes || []).map((s) => this._knxRow(master, status, "scenes", s.id, s.name, "", s, "mdi:palette-outline"));
    const circadian = [this._knxRow(master, status, "circadian", "", "Circadian lighting", "On / off for the whole installation", null, "sun")];
    return `
      <div class="knx-table">${head}
        <p class="knx-intro">Each light, group and scene listens to the KNX group addresses below, as set in the ETS project. Status addresses tell KNX what changed.</p>
        <div class="knx-legend"><span class="knx-chip"><em>On/off</em>control</span><span>KNX → Netroni</span>
          <span class="knx-chip state"><em>On/off</em>status</span><span>Netroni → KNX</span></div>
        ${this._admin ? this._knxLayoutTool(entry, status) : ""}
        ${section("Lights", "mdi:lightbulb-outline", lights, "lights", (master.lights || []).map((l) => l.id))}
        ${section("Groups", "mdi:lightbulb-group-outline", groups, "groups", (master.groups || []).map((g) => g.id))}
        ${scenes.length ? `
      <div class="knx-group-title"><ha-icon icon="mdi:palette-outline"></ha-icon>Scenes<span>${scenes.length}</span>${allButtons("scenes", (master.scenes || []).map((s) => s.id))}</div>
      <div class="knx-scene-address">
        <div class="grow"><div>Scene numbers arrive on</div>
          <div class="sub">KNX buttons and visualisations usually recall a scene by its number (1 to 64), all sent to this one address.</div></div>
        <input id="knx-scenes-${entry}" class="knx-scene-input" value="${esc(status.scene_address)}" placeholder="e.g. 1/7/0" autocomplete="off" spellcheck="false" ${this._admin ? "" : "disabled"}>
        ${this._admin ? `<button class="btn secondary small" data-action="knx-scene-address" data-entry="${entry}">Save</button>` : ""}
      </div>
      <div class="knx-list">${scenes.join("")}</div>` : ""}
        ${section("Circadian", "sun", circadian)}
      </div>`;
  }

  /** The layout tool: a main group, a middle group per function, then fill in (or replace) or clear. */
  _knxLayoutTool(entry, status) {
    const tool = (this._knxTool[entry] ||= { main: 1, middles: { ...KNX_LAYOUT }, replace: false });
    const rows = KNX_LAYOUT_ROWS.map(([fn, name, icon, note]) => `
      <div class="knx-layout-row ${fn.endsWith("_state") ? "state" : ""}">
        <ha-icon icon="${icon}"></ha-icon>
        <div class="knx-layout-name">${name}${note ? `<small>${note}</small>` : ""}</div>
        <div class="knx-addr" title="${esc(name)}">
          <span class="knx-seg locked" data-main="${entry}">${tool.main}</span><i>/</i>
          <input class="knx-seg edit" type="number" min="0" max="7" inputmode="numeric" aria-label="${esc(name)}: middle group"
            data-action="knx-middle" data-entry="${entry}" data-function="${fn}" value="${tool.middles[fn]}"><i>/</i>
          <span class="knx-seg n">n</span>
        </div>
      </div>`).join("");
    const any = ["lights", "groups", "scenes"].some((k) => Object.keys(status[k] || {}).length) || Object.keys(status.circadian || {}).length;
    return `
      <div class="knx-layout">
        <div class="knx-layout-side">
          <div class="knx-layout-title">Address layout</div>
          <p>One middle group per function, and the same number <b>n</b> for a light in every one of them.</p>
          <div class="knx-main-field"><label for="knx-main-${entry}">Main group</label>
            <div class="knx-main-box">
              <input id="knx-main-${entry}" type="number" min="0" max="31" inputmode="numeric" data-action="knx-main" data-entry="${entry}" value="${tool.main}">
              <div class="knx-steps">
                <button type="button" data-action="knx-main-step" data-entry="${entry}" data-dir="1" aria-label="Next main group" ${tool.main >= 31 ? "disabled" : ""}>
                  <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M5 0 10 6H0z"/></svg></button>
                <button type="button" data-action="knx-main-step" data-entry="${entry}" data-dir="-1" aria-label="Previous main group" ${tool.main <= 0 ? "disabled" : ""}>
                  <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M0 0h10L5 6z"/></svg></button>
              </div>
            </div></div>
          <label class="knx-check"><input type="checkbox" data-action="knx-replace" data-entry="${entry}" ${tool.replace ? "checked" : ""}>
            <span>Replace the addresses already set</span></label>
          <div class="knx-layout-actions">
            <button class="btn" data-action="knx-fill" data-entry="${entry}">${tool.replace ? "Replace all" : "Fill in"}</button>
            ${any ? `<button class="btn secondary knx-clear" data-action="knx-clear" data-entry="${entry}">Clear all</button>` : ""}
          </div>
        </div>
        <div class="knx-layout-rows">${rows}</div>
      </div>`;
  }

  /** One light, group, scene or circadian: its addresses as chips, edited in place. */
  _knxRow(master, status, kind, id, name, sub, item, icon) {
    const entry = master.entry_id;
    const have = (kind === "circadian" ? status.circadian : status[kind]?.[id]) || {};
    const key = `${kind}|${id}`;
    const editing = this._knxEdit === `${entry}|${key}`;
    const functions = KNX_FUNCTIONS[kind](item);
    // A scene's own address is 1 bit (on: recall, off: scene off); its number goes on the shared scene address.
    const label = (f) => (kind === "scenes" && f === "switch" ? "Recall / off (1 bit: on recalls, off turns the scene off)"
      : kind === "scenes" && f === "number" ? `KNX scene number (1-64), sent to the scene address${status.scene_address ? ` ${status.scene_address}` : ""}`
        : KNX_LABELS[f]);
    const short = (f) => (kind === "scenes" && f === "switch" ? "Recall / off" : KNX_SHORT[f]);
    const chips = functions.filter((f) => have[f] !== undefined).map((f) => `
      <span class="knx-chip ${f.endsWith("_state") ? "state" : ""}" title="${esc(label(f))}">
        <em>${short(f)}</em>${esc(f === "number" ? `scene ${have[f]}${status.scene_address ? ` on ${status.scene_address}` : ""}` : have[f])}</span>`).join("");
    const iconHtml = icon === "sun" ? sunSvg("knx-row-icon") : `<ha-icon class="knx-row-icon" icon="${icon}"></ha-icon>`;
    // The switch: on unless taken off KNX (without addresses yet too: Fill in gives them some).
    const off = kind !== "circadian" && (status.off?.[kind] || []).includes(id);
    const on = !off;
    const toggle = kind === "circadian" ? "<span></span>" : `<label class="tw knx-on" title="${on ? "On KNX" : "Not on KNX"}">
      <input type="checkbox" data-action="knx-thing-on" data-entry="${entry}" data-kind="${kind}" data-id="${esc(id)}"
        aria-label="${esc(name)} on KNX" ${on ? "checked" : ""} ${this._admin ? "" : "disabled"}><span class="switch"></span></label>`;
    const form = editing ? `
      <div class="knx-edit" data-key="${esc(key)}">
        <div class="knx-grid">${functions.map((f) => `
          <label class="field"><span>${esc(label(f))}</span><input data-function="${f}" value="${esc(have[f] ?? "")}"
            placeholder="${f === "number" ? "1-64" : "e.g. 1/0/1"}" autocomplete="off" spellcheck="false"></label>`).join("")}</div>
        <div class="actions left"><button class="btn small" data-action="knx-addresses-save" data-entry="${entry}" data-kind="${kind}" data-id="${esc(id)}">Save</button>
          <button class="btn secondary small" data-action="knx-addresses-edit" data-entry="${entry}" data-key="">Cancel</button>
          ${kind !== "circadian" ? `<button class="btn secondary small knx-populate" data-action="knx-populate" data-entry="${entry}" data-kind="${kind}" data-id="${esc(id)}"
            title="The next free addresses in the address layout"><ha-icon icon="mdi:auto-fix"></ha-icon>Fill in</button>` : ""}
          ${Object.keys(have).length ? `<button class="btn secondary small knx-clear knx-clear-one" data-action="knx-addresses-clear" data-entry="${entry}" data-kind="${kind}" data-id="${esc(id)}">
            <ha-icon icon="mdi:eraser"></ha-icon>Clear</button>` : ""}</div>
      </div>` : "";
    return `
      <div class="knx-item ${editing ? "editing" : ""} ${off ? "off" : ""}">
        <div class="knx-item-row">
          ${toggle}${iconHtml}
          <div class="knx-item-name"><div>${esc(name)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>
          <div class="knx-chips">${chips ? `${off ? `<span class="knx-none">Off</span>` : ""}${chips}` : `<span class="knx-none">${off || kind === "circadian" ? "Not on KNX" : "No addresses yet"}</span>`}</div>
          ${this._admin && !editing ? `<button class="icon-btn knx-edit-btn" data-action="knx-addresses-edit" data-entry="${entry}" data-key="${esc(key)}"
            title="Edit ${esc(name)}'s addresses" aria-label="Edit ${esc(name)}'s addresses"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>` : ""}
        </div>${form}
      </div>`;
  }

  // --- KNX actuators (xp-master docs/knx.md): a KNX actuator's channels as lights -----------------

  /** The KNX page's list of actuators: each with its channels' addresses, edited in place. */
  _knxActuators(master, status) {
    if (!master.knx_devices) return "";
    const entry = master.entry_id;
    const actuators = (master.minis || []).filter(isKnx);
    const edit = this._knxDev?.entry === entry ? this._knxDev : null;
    const rows = actuators.map((m) => (edit?.uid === m.uid ? this._knxDevForm(master, edit) : this._knxDevRow(master, m))).join("");
    const adding = edit && !edit.uid ? this._knxDevForm(master, edit) : "";
    const add = this._admin && !edit
      ? `<div class="knx-all"><button class="btn secondary small knx-dev-add" data-action="knx-dev-new" data-entry="${entry}">
          <ha-icon icon="mdi:plus"></ha-icon>Add actuator</button></div>` : "";
    const empty = `<div class="knx-dev-empty">
        <ha-icon icon="mdi:light-switch"></ha-icon>
        <div><div>Switch KNX lights from Netroni</div>
          <div class="sub">Add a KNX switching or dimming actuator. Each channel becomes a light that X-Pack buttons, Home Assistant and the apps can switch, and it follows the actuator's status, also when it is switched on KNX.</div></div>
      </div>`;
    return `
      <div class="knx-group-title knx-dev-title"><ha-icon icon="mdi:light-switch"></ha-icon>KNX actuators<span>${actuators.length}</span>${add}</div>
      ${rows || adding ? `<div class="knx-list">${rows}${adding}</div>` : empty}
      ${actuators.length && !status.connected ? `<div class="sub pad">${status.enabled ? "Not connected to KNX: the actuators are offline." : "KNX is off: the actuators are offline."}</div>` : ""}`;
  }

  /** One actuator: its name, its channels as address chips, online. */
  _knxDevRow(master, mini) {
    const entry = master.entry_id;
    const channels = Object.entries(mini.knx?.channels || {}).sort((a, b) => a[0] - b[0]);
    const dimming = channels.some(([, f]) => f.brightness);
    const chips = channels.map(([ch, f]) => {
      const cmd = f.brightness || f.switch;
      const state = f.brightness_state || f.switch_state;
      return `<span class="knx-chip" title="Channel ${ch}: ${esc([cmd, state].filter(Boolean).join(", status "))}"><em>${ch}</em>${esc(cmd)}${state ? `<i class="knx-dev-state">${esc(state)}</i>` : ""}</span>`;
    }).join("");
    const sub = channels.length
      ? `${channels.length} channel${channels.length === 1 ? "" : "s"} · ${dimming ? "dimming" : "switching"}`
      : "No channels yet";
    return `
      <div class="knx-item">
        <div class="knx-item-row knx-dev-row">
          ${KNX_SVG}
          <div class="knx-item-name"><div>${esc(mini.name)}</div><div class="sub">${sub}</div></div>
          <div class="knx-chips">${chips || `<span class="knx-none">No channels yet</span>`}</div>
          ${this._chip(mini.online, "Online", "Offline")}
          ${this._admin ? `<button class="icon-btn knx-edit-btn" data-action="knx-dev-edit" data-entry="${entry}" data-uid="${esc(mini.uid)}"
            title="Edit ${esc(mini.name)}" aria-label="Edit ${esc(mini.name)}"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>` : "<span></span>"}
        </div>
      </div>`;
  }

  /** The form: a name, and a card per channel with its four addresses (command and status side by side). */
  _knxDevForm(master, d) {
    const entry = master.entry_id;
    const used = new Set(d.channels.map((c) => c.ch));
    const cards = d.channels.map((c, i) => {
      const options = Array.from({ length: KNX_CHANNEL_MAX }, (_, k) => k + 1)
        .filter((n) => n === c.ch || !used.has(n))
        .map((n) => `<option value="${n}" ${n === c.ch ? "selected" : ""}>${n}</option>`).join("");
      const error = d.errors?.[i];
      const field = ([fn, label]) => {
        const bad = error?.fields?.includes(fn);
        return `<label class="field knx-dev-field ${fn.endsWith("_state") ? "state" : ""} ${bad ? "bad" : ""}"><span>${label}</span>
          <input data-ch-index="${i}" data-function="${fn}" value="${esc(c[fn] || "")}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
      };
      return `
        <div class="knx-dev-ch ${error ? "bad" : ""}">
          <div class="knx-dev-ch-head">
            <label class="knx-dev-ch-num">Channel<select data-ch-index="${i}" data-function="ch" aria-label="Channel number">${options}</select></label>
            ${d.channels.length > 1 ? `<button class="icon-btn small" data-action="knx-dev-drop-channel" data-index="${i}" title="Remove this channel" aria-label="Remove channel ${c.ch}">
              <ha-icon icon="mdi:close"></ha-icon></button>` : ""}
          </div>
          <div class="knx-dev-fields">${KNX_DEV_FIELDS.map(field).join("")}</div>
          ${error ? `<div class="knx-dev-error">${esc(error.text)}</div>` : ""}
        </div>`;
    }).join("");
    const more = d.channels.length < KNX_CHANNEL_MAX
      ? `<button class="knx-dev-ch knx-dev-more" data-action="knx-dev-add-channel"><ha-icon icon="mdi:plus"></ha-icon>Add channel</button>` : "";
    return `
      <div class="knx-item editing">
        <div class="knx-dev-form" data-entry="${entry}">
          <div class="knx-dev-head">
            <label class="field knx-dev-name ${d.nameError ? "bad" : ""}"><span>Name</span>
              <input id="knx-dev-name" value="${esc(d.name)}" placeholder="Kitchen actuator" maxlength="64" autocomplete="off"></label>
            <p class="sub">Enter the group addresses from the ETS project. A switch or brightness address is required. Status addresses keep the light in step with the actuator.</p>
          </div>
          <div class="knx-dev-channels">${cards}${more}</div>
          ${d.formError ? `<div class="knx-dev-error">${esc(d.formError)}</div>` : ""}
          <div class="actions left">
            <button class="btn small" data-action="knx-dev-save" ${this._busy ? "disabled" : ""}>${d.uid ? "Save" : "Add actuator"}</button>
            <button class="btn secondary small" data-action="knx-dev-cancel">Cancel</button>
            ${d.uid ? `<button class="btn secondary small knx-clear knx-clear-one" data-action="remove" data-entry="${entry}" data-uid="${esc(d.uid)}">
              <ha-icon icon="mdi:trash-can-outline"></ha-icon>Remove actuator</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  /** Open the form for a new actuator (uid null), or for one there is. */
  _knxDevOpen(entry, uid) {
    const mini = uid ? this._mini(entry, uid) : null;
    const channels = mini
      ? Object.entries(mini.knx?.channels || {}).sort((a, b) => a[0] - b[0]).map(([ch, f]) => ({ ch: Number(ch), ...f }))
      : [{ ch: 1 }];
    this._knxDev = { entry, uid, name: mini?.name || "", channels: channels.length ? channels : [{ ch: 1 }], errors: {} };
    this._renderMain();
    this.shadowRoot.getElementById("knx-dev-name")?.focus();
  }

  /** What is typed in the open form, into its state (before it is drawn again). */
  _knxDevRead() {
    const d = this._knxDev;
    const form = this.shadowRoot.querySelector(".knx-dev-form");
    if (!d || !form) return d;
    d.name = form.querySelector("#knx-dev-name")?.value ?? d.name;
    form.querySelectorAll("[data-ch-index]").forEach((el) => {
      const c = d.channels[Number(el.dataset.chIndex)];
      if (!c) return;
      if (el.dataset.function === "ch") c.ch = Number(el.value);
      else c[el.dataset.function] = el.value.trim();
    });
    return d;
  }

  _knxDevAddChannel() {
    const d = this._knxDevRead();
    if (!d || d.channels.length >= KNX_CHANNEL_MAX) return;
    const used = new Set(d.channels.map((c) => c.ch));
    const ch = Array.from({ length: KNX_CHANNEL_MAX }, (_, k) => k + 1).find((n) => !used.has(n));
    // The next channel's addresses continue the last one's, when they end in a number: 3/0/1 -> 3/0/2.
    const last = d.channels[d.channels.length - 1] || {};
    const next = (a) => (a && /^\d+\/\d+\/\d+$/.test(a) && +a.split("/")[2] < 255 ? a.replace(/\d+$/, (n) => String(+n + 1)) : "");
    d.channels.push({ ch, ...Object.fromEntries(KNX_DEV_FIELDS.map(([fn]) => [fn, next(last[fn])]).filter(([, v]) => v)) });
    d.errors = {};
    this._renderMain();
  }

  _knxDevDropChannel(index) {
    const d = this._knxDevRead();
    if (!d) return;
    d.channels.splice(index, 1);
    d.errors = {};
    this._renderMain();
  }

  /** Every field checked before anything is sent; each problem shown at its channel. */
  _knxDevCheck(d) {
    d.errors = {};
    d.nameError = false;
    d.formError = "";
    let ok = true;
    d.channels.forEach((c, i) => {
      const bad = KNX_DEV_FIELDS.map(([fn]) => fn).filter((fn) => c[fn] && !knxAddressOk(c[fn]));
      if (d.channels.findIndex((o) => o.ch === c.ch) !== i) {
        d.errors[i] = { fields: [], text: `Channel ${c.ch} is already used. Choose another number.` };
        ok = false;
      } else if (bad.length) {
        d.errors[i] = { fields: bad, text: "Enter a group address like 1/0/1 (main 0-31, middle 0-7, sub 0-255)." };
        ok = false;
      } else if (!c.switch && !c.brightness) {
        d.errors[i] = { fields: ["switch", "brightness"], text: "A switch or brightness address is required." };
        ok = false;
      }
    });
    if (!d.channels.length) {
      d.formError = "Add at least one channel.";
      ok = false;
    }
    return ok;
  }

  async _knxDevSave() {
    const d = this._knxDevRead();
    if (!d || !this._knxDevCheck(d)) {
      this._renderMain();
      return;
    }
    const channels = Object.fromEntries(d.channels.map((c) => [String(c.ch),
      Object.fromEntries(KNX_DEV_FIELDS.map(([fn]) => [fn, c[fn]]).filter(([, v]) => v))]));
    const name = d.name.trim();
    try {
      if (d.uid) {
        const mini = this._mini(d.entry, d.uid);
        if (name && name !== mini?.name) await this._call({ type: "netroni/mini_rename", entry_id: d.entry, uid: d.uid, name });
        await this._call({ type: "netroni/knx_set_device", entry_id: d.entry, uid: d.uid, channels });
        this._toast(`${name || mini?.name || "KNX actuator"} saved`);
      } else {
        const added = await this._call({ type: "netroni/knx_add_device", entry_id: d.entry, channels, ...(name ? { name } : {}) });
        this._toast(`${added?.name || "KNX actuator"} added`);
      }
      this._knxDev = null;
    } catch (err) {
      d.formError = err?.message || String(err);
    }
    this._renderMain();
  }

  /** A KNX actuator in Overview: its channels as lights, as an XP-Mini's ports. */
  _knxCard(master, mini) {
    const data = `data-entry="${master.entry_id}" data-uid="${esc(mini.uid)}"`;
    const name = esc(mini.name);
    const lights = master.lights.filter((l) => l.mini_uid === mini.uid).sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
    const channels = mini.knx?.channels || {};
    const banner = !mini.online
      ? this._banner("warn", "mdi:lan-disconnect", `<b>${name} is offline.</b> The XP-Master is not connected to KNX, so its lights cannot be switched. Check the KNX settings.`,
        `<button class="btn secondary" data-action="tab" data-tab="settings">KNX settings</button>`)
      : "";
    const gear = this._admin
      ? `<button class="icon-btn" data-action="knx-dev-edit" ${data} title="Edit its channels, or remove it"><ha-icon icon="mdi:cog-outline"></ha-icon></button>` : "";
    const key = this._miniKey(master, mini.uid);
    const closed = this._collapsed.has(key);
    const tiles = lights.map((l) => {
      const f = channels[String(portOf(l))] || {};
      return `
        <div class="port knx-ch">
          <div class="port-head"><span class="port-name">Channel ${portOf(l)}</span>
            <span class="knx-ch-addr">${esc(f.brightness || f.switch || "")}</span></div>
          ${this._light(master, l, false)}
        </div>`;
    }).join("");
    return `
      <section class="card mini ${mini.online ? "" : "offline"} ${this._focused === mini.uid ? "focused" : ""}" id="mini-${esc(mini.uid)}">
        <div class="card-head">
          ${this._chevron(key, "its channels")}
          ${KNX_SVG}
          <div class="grow fold" data-action="collapse" data-key="${esc(key)}">
            <h3>${name}</h3>
            <div class="sub">KNX actuator · ${lights.length} channel${lights.length === 1 ? "" : "s"}${mini.area ? ` · ${esc(mini.area)}` : ""}</div>
          </div>
          ${gear}
          ${this._chip(mini.online, "Online", "Offline")}
          ${mini.device_id ? this._deviceLink(mini.device_id) : ""}
        </div>
        ${banner}
        ${closed ? this._miniSummary(master, mini) : `<div class="ports">${tiles || `<div class="empty small">No channels yet.</div>`}</div>`}
      </section>`;
  }

  async _setControl(entry, fields) {
    try {
      this._control[entry] = await this._call({ type: "netroni/control_set", entry_id: entry, ...fields });
      return true;
    } catch {
      return false;
    } finally {
      this._renderMain();
    }
  }

  async _saveControl(entry) {
    const port = Number(this.shadowRoot.getElementById(`control-port-${entry}`)?.value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      this._toast("The port is a number from 1 to 65535");
      return;
    }
    const fields = { port };
    const password = this.shadowRoot.getElementById(`control-password-${entry}`)?.value ?? "";
    if (password) fields.password = password; // empty: keep the one set
    if (await this._setControl(entry, fields)) this._toast("Control systems settings saved");
  }

  /** The installers' command page (served with the panel), with this XP-Master's address and port. */
  _controlDocUrl(master, status) {
    const loopback = ["127.0.0.1", "localhost", "::1"].includes(master.host);
    const host = loopback ? this._artnet[master.entry_id]?.address || "" : master.host || "";
    const q = new URLSearchParams({ ...(host ? { host } : {}), port: String(status.port || 23) });
    return `/netroni_static/control-commands.html?${q}`;
  }

  /** Control systems over TCP (Crestron, Extron, Control4…): xp-master docs/control-tcp.md. */
  _controlSection(master) {
    const entry = master.entry_id;
    const status = this._control[entry];
    const title = "Control systems (TCP)";
    if (!status) return `<h4>${title}</h4><div class="empty small">Loading…</div>`;
    if (status.failed) return `<h4>${title}</h4>${this._banner("warn", "mdi:alert-outline", `Could not be read: ${esc(status.failed)}`)}`;
    const lock = this._admin ? "" : "disabled";
    const time = (s) => new Date(s * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    let line = "";
    if (status.enabled) {
      const who = (status.connections || []).map((c) => `${esc(c.address)} (since ${time(c.since)})`);
      line = !status.listening
        ? `Not listening${status.error ? `: ${esc(status.error)}` : ""}.`
        : `Listening on port <b>${status.port}</b>${status.password_set ? ", with a password" : ", <b>no password</b>"}. `
          + (who.length ? `Connected: ${who.join(", ")}.` : "Nothing connected.");
    }
    return `
      <h4>${title}</h4>
      <div class="set-row">
        <div class="grow"><div>${title}</div><div class="sub">Plain-text commands over TCP for control systems (Crestron, Extron, Control4, Savant…): scenes, groups and lights, with every change reported back. From the home network only; not encrypted: set a password.</div></div>
        <label class="tw"><input type="checkbox" data-action="control-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
      </div>
      ${line ? `<div class="sub pad">${line}</div>` : ""}
      <div class="sub pad"><a href="${this._controlDocUrl(master, status)}" target="_blank" rel="noopener">Command reference for installers</a></div>
      <div class="control-form">
        <div class="field-row">
          <label class="field"><span>Port</span>
            <input id="control-port-${entry}" type="number" min="1" max="65535" value="${esc(status.port)}" ${lock}></label>
          <label class="field"><span>Password</span>
            <input id="control-password-${entry}" type="password" value="" placeholder="${status.password_set ? "•••••••• (set; leave empty to keep it)" : "none"}" autocomplete="off" ${lock}></label>
        </div>
        ${this._admin ? `<div class="actions left"><button class="btn" data-action="control-save" data-entry="${entry}">Save</button>
          ${status.password_set ? `<button class="btn secondary" data-action="control-clear-password" data-entry="${entry}">Remove password</button>` : ""}</div>` : ""}
      </div>`;
  }

  /** A device's name in Settings, linked to its Home Assistant device page when it has one. */
  _nameLink(deviceId, name) {
    return deviceId
      ? `<a class="fact-link" data-action="device" data-device="${esc(deviceId)}" title="Its device page">${esc(name)}</a>`
      : esc(name);
  }

  /** What is online on the XP-Link's ports: "no devices connected", "3 devices online on port 1",
   * "3 devices online on port 1, 1 on port 2". */
  _linkOnline(ports) {
    if (!ports.length) return "no devices connected";
    const [first, ...rest] = ports;
    return `${first.online} ${first.online === 1 ? "device" : "devices"} online on port ${first.port}`
      + rest.map((p) => `, ${p.online} on port ${p.port}`).join("");
  }

  /** The universe an XP-Mini's DMX block is in, for Art-Net and sACN while they are on: the one set,
   * plus its port's place among the ports with DMX (the status's "ports"; none: the own universe). */
  _miniUniverse(master, mini) {
    const parts = [];
    for (const [name, st, base] of [["Art-Net", this._artnet[master.entry_id], "port_address"], ["sACN", this._sacn[master.entry_id], "universe"]]) {
      if (!st || st.failed || !st.enabled || st[base] == null) continue;
      const ports = st.ports || [];
      const offset = ports.length ? ports.indexOf(mini.link_port || 0) : 0;
      parts.push([name, offset < 0 ? null : st[base] + offset]);
    }
    if (!parts.length || parts.every(([, u]) => u === null)) return "";  // not controlled by DMX: no line
    const value = parts.length === 2 && parts[0][1] === parts[1][1]
      ? `${parts[0][1]}`
      : parts.map(([name, u]) => `${name} ${u === null ? "none" : u}`).join(" · ");
    return this._fact("Universe", esc(value));
  }

  // --- the RS-485 channels of an XP-Master with several (the IPCBOX-CM5) ---------------------------

  /** The pairs as saved, with the choice not yet saved over them. */
  _rs485Pairs(entry) {
    const st = this._rs485[entry] || {};
    return { ch0_ch1: st.ch0_ch1 || "data2", ch2_ch3: st.ch2_ch3 || "data2", ...(this._rs485Draft[entry] || {}) };
  }

  _rs485Summary(entry) {
    const st = this._rs485[entry];
    if (this._rs485Restart[entry]) return "Restarting with the new ports…";
    if (!st) return "";
    if (st.failed) return "Could not be read";
    const ports = st.ports || [];
    const whole = ports.filter((p) => p.dmx).length;
    const alone = ports.length - whole;
    const parts = [];
    if (whole) parts.push(`${whole} port${whole === 1 ? "" : "s"} with DMX`);
    if (alone) parts.push(`${alone} port${alone === 1 ? "" : "s"} with Visio-Link data only`);
    return parts.join(" · ");
  }

  _rs485Section(master) {
    const entry = master.entry_id;
    const st = this._rs485[entry];
    const restarting = this._rs485Restart[entry];
    if (restarting && !st?.available) {  // the service is away while it restarts
      return this._banner("info", "mdi:restart", "The Netroni service is restarting to start the ports this way. It is back in a few seconds.");
    }
    const lock = this._admin ? "" : "disabled";
    const chosen = this._rs485Pairs(entry);
    const changed = ["ch0_ch1", "ch2_ch3"].some((pair) => chosen[pair] !== (st[pair] || "data2"));
    const running = st.ports || [];
    // the devices online on each channel now (a whole port's on its first channel)
    const onlineOn = {};
    for (const port of running) {
      for (const ch of port.channels) onlineOn[ch] = ch === port.channels[0] ? port.devices_online : 0;
    }
    const art = this._artnet[entry], sacn = this._sacn[entry];
    // The ports with DMX take the universe set and the next ones, in order, with no gaps (as the
    // service does): here for the pairs as chosen, saved or not.
    const dmxPairs = ["ch0_ch1", "ch2_ch3"].filter((pair) => chosen[pair] === "full" && (st.pairs || []).includes(pair));
    const universes = (pair) => {
      const offset = dmxPairs.indexOf(pair);
      if (offset < 0) return "";
      const parts = [];
      if (art && !art.failed && art.enabled) parts.push(`Art-Net universe ${art.port_address + offset}`);
      if (sacn && !sacn.failed && sacn.enabled) parts.push(`sACN universe ${sacn.universe + offset}`);
      return parts.join(", ");
    };
    const terminal = (ch, role) => `
      <div class="rs485-term rs485-${role}">
        <div class="rs485-ch">${esc(ch)}</div>
        <div class="rs485-role">${role === "dmx" ? "DMX" : "Data2"}</div>
      </div>`;
    const online = (ch) => {
      const n = onlineOn[ch];
      return n ? ` · ${n} device${n === 1 ? "" : "s"} online` : "";
    };
    const alonePort = (ch) => `<div class="rs485-port">Port ${esc(ch)}<div class="sub">Visio-Link data only${online(ch)}</div></div>`;
    const pairs = { ch0_ch1: ["CH0", "CH1"], ch2_ch3: ["CH2", "CH3"] };
    const blocks = [];
    for (const [pair, [first, second]] of Object.entries(pairs)) {
      const has = (st.channels || []).filter((ch) => ch === first || ch === second);
      if (!has.length) continue;
      if (!(st.pairs || []).includes(pair)) {  // only one channel of the pair is RS-485 here
        blocks.push(`<div class="rs485-pair">
          <div class="rs485-terms">${has.map((ch) => terminal(ch, "data2")).join("")}</div>
          <div class="rs485-ports">${has.map(alonePort).join("")}</div>
        </div>`);
        continue;
      }
      const whole = chosen[pair] === "full";
      const seg = (use, label) =>
        `<button class="seg-btn ${chosen[pair] === use ? "active" : ""}" data-action="rs485-use" data-entry="${entry}" data-pair="${pair}" data-use="${use}" ${lock}>${label}</button>`;
      const ports = whole
        ? `<div class="rs485-port whole">Port ${first}+${second}<div class="sub">Visio-Link data and DMX${universes(pair) ? ` · ${universes(pair)}` : ""}${online(first)}</div></div>`
        : [first, second].map(alonePort).join("");
      const moving = whole && onlineOn[second] ? `<div class="sub warn-text">${onlineOn[second]} device${onlineOn[second] === 1 ? " is" : "s are"} on ${second} now. Once ${second} sends DMX, connect ${onlineOn[second] === 1 ? "it" : "them"} to the ${first}+${second} cable.</div>` : "";
      blocks.push(`<div class="rs485-pair">
        <div class="rs485-terms">${terminal(first, "data2")}${terminal(second, whole ? "dmx" : "data2")}</div>
        <div class="rs485-ports">${ports}</div>
        <div class="seg">${seg("data2", "Data2+Data2")}${seg("full", "Data2+DMX")}</div>
        ${whole ? `<div class="sub">Wiring: Visio-Link cable's data pair (RJ45 pins 3, 6 and 8) to ${first}, DMX pair (pins 1, 2 and 7) to ${second}.</div>` : ""}
        ${moving}
      </div>`);
    }
    return `
      <div class="sub pad">Each RS-485 channel works as its own Visio-Link port and controls the X-Packs, sensors and XP-Minis connected to it. Two channels can also be paired into one port with DMX: the first channel carries the Visio-Link data and the second sends DMX to the XP-Minis.</div>
      ${restarting ? this._banner("info", "mdi:restart", "The Netroni service is restarting to start the ports this way. It is back in a few seconds.") : ""}
      <div class="rs485-board">${blocks.join("")}</div>
      ${changed && this._admin ? `
        <div class="rs485-save">
          <div class="sub">Saving restarts the Netroni service, so the ports start this way. It is back in a few seconds, and it starts the same way after every reboot.</div>
          <div class="actions left"><button class="btn" data-action="rs485-save" data-entry="${entry}">Save</button>
            <button class="btn secondary" data-action="rs485-discard" data-entry="${entry}">Discard</button></div>
        </div>` : ""}`;
  }

  async _saveRs485(entry) {
    let result;
    try {
      result = await this._call({ type: "netroni/rs485_set", entry_id: entry, ...this._rs485Pairs(entry) });
    } catch {
      return;
    }
    delete this._rs485Draft[entry];
    this._rs485[entry] = result;
    if (result.restarting) {
      this._rs485Restart[entry] = Date.now();
      this._toast("Saved. The Netroni service is restarting with the new ports.");
      setTimeout(() => this._rs485Back(entry), 4000);
    } else {
      this._toast("Saved");
    }
    this._renderMain();
  }

  /** After a restart for new ports: the ports as they run once the service is back (up to a minute). */
  async _rs485Back(entry) {
    const since = this._rs485Restart[entry];
    if (!since) return;
    let status = null;
    try {  // the service restarts half a second after its reply: what answers now is the new one
      status = await this._hass.callWS({ type: "netroni/rs485_status", entry_id: entry });
    } catch {}
    if (status?.available || Date.now() - since > 60000) {
      delete this._rs485Restart[entry];
      if (status) this._rs485[entry] = status;
      this._renderMain();
      return;
    }
    setTimeout(() => this._rs485Back(entry), 2000);
  }

  async _setArtnet(entry, fields) {
    try {
      this._artnet[entry] = await this._call({ type: "netroni/artnet_set", entry_id: entry, ...fields });
    } catch {}
    this._renderMain(); // also puts a switch back when the change was refused
  }

  async _setSacn(entry, fields) {
    try {
      this._sacn[entry] = await this._call({ type: "netroni/sacn_set", entry_id: entry, ...fields });
    } catch {}
    this._renderMain(); // also puts a switch back when the change was refused
  }

  async _saveUniverse() {
    const { entry, protocol } = this._dialog;
    const [low, high] = UNIVERSES[protocol];
    const value = Number(this.shadowRoot.getElementById("universe-value")?.value);
    if (!Number.isInteger(value) || value < low || value > high) {
      this._toast(`The universe is a whole number, ${low}–${high}`);
      return;
    }
    await this._run(async () => {
      if (protocol === "sacn") this._sacn[entry] = await this._call({ type: "netroni/sacn_set", entry_id: entry, universe: value });
      else this._artnet[entry] = await this._call({ type: "netroni/artnet_set", entry_id: entry, port_address: value });
      this._renderMain();
    });
  }

  async _setChannel(entry, channel) {
    try {
      await this._call({ type: "netroni/update_channel", entry_id: entry, channel });
      this._toast(channel === "beta" ? "Beta releases will be offered" : "Only stable releases will be offered");
    } catch {}
  }

  async _saveCurve() {
    const { entry, uid, curve } = this._dialog;
    const mini = this._mini(entry, uid);
    const label = mini?.settings_offered?.dimming_curves?.[String(curve)] || String(curve);
    if (curve === mini?.dimming_curve) {
      this._closeDialog();
      return;
    }
    await this._run(async () => {
      await this._call({ type: "netroni/set_curve", entry_id: entry, uid, curve });
      this._toast(`${mini?.name || uid} now dims with ${label}`);
    });
  }

  _settingsCard(master) {
    const entry = master.entry_id;
    const xpMaster = master.product !== "XP-Bridge";
    const lock = this._admin ? "" : "disabled";
    // This Home Assistant's own XP-Master is reached on 127.0.0.1: its address on the network is the
    // one the Art-Net node reports, once read.
    const loopback = ["127.0.0.1", "localhost", "::1"].includes(master.host);
    const host = loopback ? this._artnet[entry]?.address || "" : master.host;
    const device = master.device_id
      ? `<a class="fact-link" data-action="device" data-device="${esc(master.device_id)}" title="Rename it on its device page">${esc(master.name)}</a>`
      : esc(master.name);
    let html = `
      <h4>This ${esc(master.product || "XP-Master")}</h4>
      <div class="facts">
        ${this._fact("Name", device)}
        ${host ? this._fact(/[a-z]/i.test(host) ? "Address" : "IP address", esc(host)) : ""}
        ${this._fact("Serial", esc(master.master_id))}
        ${master.release ? this._fact("Software", esc(master.release)) : ""}
      </div>`;
    if (master.update_channel) {
      const seg = (channel, label) =>
        `<button class="seg-btn ${master.update_channel === channel ? "active" : ""}" data-action="update-channel" data-entry="${entry}" data-channel="${channel}" ${lock}>${label}</button>`;
      const available = master.update_available
        ? `<div class="sub pad">Release ${esc(master.update_available)} is available: <a class="fact-link" data-action="more-info" data-entity="${esc(master.firmware_entity || "")}">install it</a>.</div>`
        : "";
      html += `
        <h4>Firmware updates</h4>
        <div class="set-row">
          <div class="grow"><div>Update channel</div><div class="sub">Beta releases come earlier and are less tested: for test and demo installations.</div></div>
          <div class="seg">${seg("stable", "Stable")}${seg("beta", "Beta")}</div>
        </div>
        ${available}`;
    }
    const xpMinis = master.minis.filter(isXpMini);
    if (xpMinis.length) {
      // Each XP-Mini's own menu, as on its card in Overview: restart, DMX, dimming curve, reset, replace, remove.
      html += `<h4>XP-Minis</h4>${xpMinis
        .map((mini) => `
          <div class="set-row">
            <div class="grow"><div>${this._nameLink(mini.device_id, mini.name)}</div>
              <div class="sub">${esc(mini.hardware_uid || mini.uid)} · ${mini.online ? `firmware ${esc(mini.firmware || "?")}` : "offline"}</div></div>
            <button class="btn secondary" data-action="mini-actions" data-entry="${entry}" data-uid="${esc(mini.uid)}" ${this._admin ? "" : "disabled"}
              title="Restart, DMX, dimming curve, factory reset, replace or remove">Manage…</button>
          </div>`)
        .join("")}`;
    }
    if (master.xpoe) {
      // X-PoE switches: each one's port settings (read from it, for everyone), its details and Remove, and
      // adding one the XP-Master doesn't see by itself.
      html += `<h4>X-PoE switches</h4>${master.minis.filter(isSwitch)
        .map((mini) => `
          <div class="set-row">
            <div class="grow"><div>${this._nameLink(mini.device_id, mini.name)}</div>
              <div class="sub">${esc(mini.xpoe.host || macText(mini.xpoe.mac))} · ${mini.online ? `firmware ${esc(mini.firmware || "?")}` : "offline"}</div></div>
            <button class="btn secondary" data-action="xpoe-ports" data-entry="${entry}" data-uid="${esc(mini.uid)}" ${mini.online ? "" : "disabled"}
              title="${mini.online ? "Load type, output range and power-on behaviour of each port" : "Only when it is online"}">Port settings…</button>
            <button class="btn secondary" data-action="mini-actions" data-entry="${entry}" data-uid="${esc(mini.uid)}" ${this._admin ? "" : "disabled"}
              title="Details or remove">Manage…</button>
          </div>`)
        .join("")}
          <div class="set-row">
            <div class="grow"><div>Add a switch by its address</div>
              <div class="sub">Switches on the network are added automatically. If one doesn't appear, add it by its IP address.</div></div>
            <button class="btn secondary" data-action="xpoe-add-address" data-entry="${entry}" ${this._admin ? "" : "disabled"}>Add…</button>
          </div>`;
    }
    if ((master.packs || []).length) {
      // As in the app's settings: each X-Pack, its firmware and update, and its menu.
      html += `<h4>X-Packs</h4>${master.packs
        .map((pack) => {
          const update = this._packUpdate(pack);
          return `
          <div class="set-row">
            <div class="grow"><div>${this._nameLink(pack.device_id, this._packName(pack))}</div>
              <div class="sub">${esc(pack.hardware_uid || pack.uid)}${pack.online ? ` · firmware ${esc(pack.firmware || "?")}` : ""}</div>
              ${update ? `<div class="sub">Firmware ${esc(update)} is available: <a class="fact-link" data-action="more-info" data-entity="${esc(pack.firmware_entity)}">install it</a>.</div>` : ""}</div>
            ${pack.online ? "" : this._chip(false, "", "Offline")}
            <button class="btn secondary" data-action="pack-actions" data-entry="${entry}" data-uid="${esc(pack.uid)}" ${this._admin ? "" : "disabled"}
              title="Rename, firmware, its buttons, or remove">Manage…</button>
          </div>`;
        })
        .join("")}`;
    }
    if (master.link) {
      // The XP-Link behind this XP-Master: its firmware and its trunk (read every 15 seconds).
      const link = master.link;
      const name = this._nameLink(link.device_id, link.name);
      const speed = (bps) => (bps >= 1e6 ? `${bps / 1e6} Mbit/s` : `${bps / 1e3} kbit/s`);
      const trunk = !link.connected ? ""
        : link.trunk_state === "up" && link.trunk_speed ? ` · trunk up at ${speed(link.trunk_speed)}`
        : link.trunk_state === "changing" ? " · trunk choosing a speed"
        : " · trunk not running";
      html += `<h4>XP-Link</h4>
          <div class="set-row">
            <div class="grow"><div>${name}</div>
              <div class="sub">${esc(link.uid)}${link.firmware ? ` · firmware ${esc(link.firmware)}` : ""}${link.connected ? ` · ${this._linkOnline(link.online || [])}` : ""}${trunk}</div>
              ${link.update_available ? `<div class="sub">Firmware ${esc(link.update_available)} is available: <a class="fact-link" data-action="more-info" data-entity="${esc(link.firmware_entity || "")}">install it</a>.</div>` : ""}</div>
            ${link.connected ? "" : this._chip(false, "", "Offline")}
          </div>`;
    }
    if (xpMaster && (this._rs485[entry]?.available || this._rs485Restart[entry])) {
      html += this._fold(entry, "rs485", "mdi:ethernet", "Visio-Link ports", this._rs485Summary(entry),
        () => this._rs485Section(master));
    }
    if (xpMaster) {
      html += this._fold(entry, "circadian", "sun", "Circadian lighting", this._circadianSummary(entry),
        () => this._circadianSection(master).replace(/^\s*<h4>[^<]*<\/h4>/, ""));
      html += this._fold(entry, "protocols", "mdi:lan", "Network protocols", this._protocolsSummary(entry),
        () => [this._artnetSection(master), this._sacnSection(master), this._proModeSection(master), this._mqttSection(master), this._controlSection(master), this._knxSection(master)]
          .filter(Boolean).map((part) => `<div class="sub-card">${part}</div>`).join(""));
    }
    if (!this._admin) html += `<p class="sub pad">An administrator can change these settings.</p>`;
    return `
      <section class="card">
        <div class="card-head">
          <ha-icon class="head-icon" icon="mdi:cog-outline"></ha-icon>
          <div class="grow"><h2>${esc(master.name)}</h2><div class="sub">${esc(master.product || "XP-Master")} settings</div></div>
        </div>
        ${html}
      </section>`;
  }

  /** A Settings section that opens and closes; closed (the start) it shows only its summary line. */
  _fold(entry, name, icon, title, summary, body) {
    const key = `open:${entry}/${name}`;
    const open = this._collapsed.has(key);
    return `
      <div class="settings-fold ${open ? "open" : ""}">
        <div class="fold-head fold" data-action="collapse" data-key="${esc(key)}" role="button" aria-expanded="${open}">
          <ha-icon class="fold-chevron" icon="${open ? "mdi:chevron-down" : "mdi:chevron-right"}"></ha-icon>
          ${icon === "sun" ? sunSvg("fold-icon") : `<ha-icon class="fold-icon" icon="${icon}"></ha-icon>`}
          <div class="grow"><div class="fold-title">${title}</div>${summary ? `<div class="sub">${summary}</div>` : ""}</div>
        </div>
        ${open ? `<div class="fold-body">${body()}</div>` : ""}
      </div>`;
  }

  _circadianSummary(entry) {
    const st = this._circadian[entry];
    if (!st) return "";
    if (st.failed) return "Could not be read";
    if (!st.enabled) return "Off";
    if (st.error) return `On · not running: ${esc(st.error)}`;
    const where = st.place_name ? ` · sun of ${esc(st.place_name)}` : "";
    const profiles = st.profiles?.length || 0;
    return `On · ${profiles} profile${profiles === 1 ? "" : "s"} · ${st.following} light${st.following === 1 ? "" : "s"}${where}`;
  }

  _protocolsSummary(entry) {
    const art = this._artnet[entry];
    const sacn = this._sacn[entry];
    const mqtt = this._mqtt[entry];
    const control = this._control[entry];
    const knx = this._knx[entry];
    const part = (name, st, on) => (!st ? "" : st.failed ? `${name} ?` : st.enabled ? `${name} ${on(st)}` : `${name} off`);
    return [
      part("Art-Net", art, (st) => `on (universe ${esc(st.port_address)})`),
      part("sACN", sacn, (st) => `on (universe ${esc(st.universe)})`),
      art && !art.failed && art.pro_mode && (art.enabled || (sacn && !sacn.failed && sacn.enabled)) ? "Pro Mode" : "",
      part("MQTT", mqtt, (st) => (st.connected ? "connected" : "not connected")),
      part("Control systems", control, (st) => (!st.listening ? "not listening" : `on port ${st.port}${st.connections?.length ? ` (${st.connections.length} connected)` : ""}`)),
      part("KNX", knx, (st) => (st.connected ? "connected" : "not connected")),
    ].filter(Boolean).join(" · ");
  }

  _artnetSection(master) {
    const entry = master.entry_id;
    const status = this._artnet[entry];
    let body;
    if (!status) body = `<div class="empty small">Loading…</div>`;
    else if (status.failed) body = this._banner("warn", "mdi:alert-outline", `Art-Net settings could not be read: ${esc(status.failed)}`);
    else {
      const lock = this._admin ? "" : "disabled";
      const lines = [];
      if (status.error) lines.push(`Not running: ${esc(status.error)}.`);
      else if (status.enabled && status.listening) {
        lines.push(`Art-Net consoles should send to <b>${esc(status.address)}</b>.`);
        lines.push(status.receiving ? `Receiving from <b>${esc(status.source)}</b>.` : `No data is arriving on universe ${esc(status.port_address)} yet.`);
        if (status.second_source) lines.push(`${esc(status.second_source)} also sends to this universe and is ignored.`);
        if (status.held_by) lines.push(heldBy(status.held_by, "Art-Net"));
        const other = status.other_universe;
        if (other) {
          const address = other.port_address ?? (other.net << 8 | other.subnet << 4 | other.universe);
          lines.push(`${esc(other.source)} sends to universe ${address}, which this XP-Master doesn't respond as.`);
        }
      }
      body = `
        <div class="set-row">
          <div class="grow"><div>Art-Net</div><div class="sub">Lets a lighting console or program control the lights over the network. Art-Net has no password: anyone on this network can then set the lights and change the XP-Minis' DMX settings.</div></div>
          <label class="tw"><input type="checkbox" data-action="artnet-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
        </div>
        <div class="set-row">
          <div class="grow"><div>Universe</div><div class="sub">The universe this XP-Master responds as, 0–32767. Some consoles count their universes from 1.</div></div>
          <div class="set-value">${esc(status.port_address)}</div>
          <button class="btn secondary" data-action="artnet-universe" data-entry="${entry}" ${lock}>Change</button>
        </div>
        ${lines.length ? `<div class="sub pad">${lines.join(" ")}</div>` : ""}`;
    }
    return `<h4>Art-Net</h4>${body}`;
  }

  _sacnSection(master) {
    const entry = master.entry_id;
    const status = this._sacn[entry];
    let body;
    if (!status) body = `<div class="empty small">Loading…</div>`;
    else if (status.failed) body = this._banner("warn", "mdi:alert-outline", `sACN settings could not be read: ${esc(status.failed)}`);
    else {
      const lock = this._admin ? "" : "disabled";
      const lines = [];
      if (status.error) lines.push(`Not running: ${esc(status.error)}.`);
      else if (status.enabled && status.listening) {
        lines.push(status.multicast
          ? `sACN consoles should send by multicast (${esc(status.multicast)}) or to <b>${esc(status.address)}</b>.`
          : `sACN consoles should send to <b>${esc(status.address)}</b> (multicast could not be joined).`);
        lines.push(status.receiving
          ? `Receiving from <b>${esc(status.source)}</b>${status.source_name ? ` (${esc(status.source_name)})` : ""}, priority ${esc(status.priority)}.`
          : `No data is arriving on universe ${esc(status.universe)} yet.`);
        if (status.second_source) lines.push(`${esc(status.second_source)} also sends to this universe and is ignored: its priority is not higher.`);
        if (status.held_by) lines.push(heldBy(status.held_by, "sACN"));
        const other = status.other_universe;
        if (other) lines.push(`${esc(other.source)} sends to universe ${esc(other.universe)}, which this XP-Master doesn't listen to.`);
      }
      body = `
        <div class="set-row">
          <div class="grow"><div>sACN</div><div class="sub">Lets a lighting console or program control the lights over the network, with a backup console taking over by priority. sACN has no password: anyone on this network can then set the lights.</div></div>
          <label class="tw"><input type="checkbox" data-action="sacn-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
        </div>
        <div class="set-row">
          <div class="grow"><div>Universe</div><div class="sub">The sACN universe this XP-Master listens to, 1–63999.</div></div>
          <div class="set-value">${esc(status.universe)}</div>
          <button class="btn secondary" data-action="sacn-universe" data-entry="${entry}" ${lock}>Change</button>
        </div>
        ${lines.length ? `<div class="sub pad">${lines.join(" ")}</div>` : ""}`;
    }
    return `<h4>sACN</h4>${body}`;
  }

  /** Circadian status of each XP-Master not read yet, or of all of them (fresh). */
  async _loadCircadian(fresh = false) {
    let changed = false;
    for (const master of this._xpMasters) {
      if (this._circadian[master.entry_id] && !fresh) continue;
      try {
        this._circadian[master.entry_id] = await this._hass.callWS({ type: "netroni/circadian_status", entry_id: master.entry_id });
      } catch (err) {
        this._circadian[master.entry_id] = { failed: err.message || String(err) };
      }
      changed = true;
    }
    if (changed && !this._dialog) this._renderMain();
  }

  /** The profile a light follows now (a recalled scene's, else its own, else its group's, as the service
   * says in "assigned"); settled: only its own or its group's, from the settings. The profile, false, or
   * null when it can't tell (no circadian here). */
  _follows(entry, lightId, settled = false) {
    const st = this._circadian[entry];
    if (!st || st.failed || !lightId) return null;
    const profiles = st.profiles || [];
    if (!settled && st.assigned) return profiles.find((p) => p.id === st.assigned[lightId]) || false;
    const own = profiles.find((p) => (p.lights || []).includes(lightId));
    if (own) return own;
    const group = (this._master(entry)?.groups || []).find((g) => g.members.includes(lightId));
    return (group && profiles.find((p) => (p.groups || []).includes(group.id))) || false;
  }

  /** " · ☀" for a line: the circadian profile with that light, group or scene ("" without one); grey for a
   * light set by hand (paused). */
  _profileTag(entry, kind, id) {
    const st = this._circadian[entry];
    if (!st || st.failed || !id) return "";
    const profile = kind === "lights" ? this._follows(entry, id) : (st.profiles || []).find((p) => (p[kind] || []).includes(id));
    return profile ? ` · ${this._sunIcon(entry, kind === "lights" ? id : null, profile)}` : "";
  }

  /** The circadian icon: amber, or grey for a light set by hand (paused until switched off). */
  _sunIcon(entry, lightId, profile) {
    const paused = lightId && (this._circadian[entry]?.paused || []).includes(lightId);
    const title = `Circadian profile: ${profile.name}${paused ? " (set by hand: paused until switched off)" : ""}`;
    return sunSvg(`chip-sun ${paused ? "paused" : ""}`, esc(title));
  }

  async _setCircadian(entry, fields) {
    try {
      const places = this._circadian[entry]?.places; // only circadian/get has them
      this._circadian[entry] = { places, ...(await this._call({ type: "netroni/circadian_set", entry_id: entry, ...fields })) };
      return true;
    } catch {
      return false;
    } finally {
      this._renderMain(); // also puts a switch back when the change was refused
    }
  }

  async _saveCircadian(entry) {
    // "Follow the sun of": Home Assistant's location, the app's, or a city (on the home clock).
    const where = this.shadowRoot.getElementById(`circadian-place-${entry}`)?.value ?? "";
    const fields = { place: where.startsWith("@") ? "" : where };
    if (where === "@home_assistant" || where === "@app") fields.location_from = where.slice(1);
    if (await this._setCircadian(entry, fields)) this._toast("Circadian settings saved");
  }

  _circadianSection(master) {
    const entry = master.entry_id;
    const status = this._circadian[entry];
    if (!status) return `<h4>Circadian lighting</h4><div class="empty small">Loading…</div>`;
    if (status.failed) return `<h4>Circadian lighting</h4>${this._banner("warn", "mdi:alert-outline", `Circadian settings could not be read: ${esc(status.failed)}`)}`;
    const lock = this._admin ? "" : "disabled";
    const lightName = (id) => {
      const light = master.lights.find((l) => l.id === id);
      return light ? light.name || light.default_name : id;
    };
    let line = "";
    if (status.enabled) {
      if (status.error) line = `Not running: ${esc(status.error)}.`;
      else if (status.sunrise || status.sunset) {
        const where = status.place_name ? ` in ${esc(status.place_name)}` : "";
        line = `Sunrise${where} ${esc(status.sunrise || "–")}, sunset ${esc(status.sunset || "after midnight")}.`;
        if (!status.following) line += " No light follows a profile yet.";
        if (status.paused?.length) line += ` Set by hand, paused until switched off: ${status.paused.map((id) => esc(lightName(id))).join(", ")}.`;
      }
    }
    const option = (value, label, current) => `<option value="${esc(value)}" ${value === current ? "selected" : ""}>${esc(label)}</option>`;
    const places = [["@home_assistant", `Home location from Home Assistant${status.home_name ? ` (${status.home_name})` : ""}`],
      ["@app", "From App"], ...(status.places || []).map((p) => [p.key, p.name])];
    const followed = status.place || (status.location_from === "app" ? "@app" : "@home_assistant");
    const profiles = status.profiles || [];
    return `
      <h4>Circadian lighting</h4>
      <div class="set-row">
        <div class="grow"><div>Circadian lighting</div><div class="sub">Changes the colour temperature and brightness of lights through the day, each following a profile. Never switches them on or off. What a profile sets, set by hand, pauses a light until it is switched off.</div></div>
        <label class="tw"><input type="checkbox" data-action="circadian-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
      </div>
      ${line ? `<div class="sub pad">${line}</div>` : ""}
      <div class="circadian-form">
        <div class="field-row">
          <label class="field"><span>Follow the sun of</span><select id="circadian-place-${entry}" ${lock}>${places.map(([v, l]) => option(v, l, followed)).join("")}</select></label>
        </div>
        ${this._admin ? `<div class="actions left"><button class="btn" data-action="circadian-save" data-entry="${entry}">Save</button></div>` : ""}
      </div>
      <div class="set-row"><div class="grow"><div>Profiles</div><div class="sub">${profiles.length
        ? profiles.map((p) => `${esc(p.name)} (${p.following} light${p.following === 1 ? "" : "s"})`).join(", ") + "."
        : "None yet."}</div></div>
        <button class="btn secondary" data-action="circadian-tab">Edit profiles</button></div>`;
  }

  /** The Circadian tab: each XP-Master's profiles, in its <netroni-circadian> (mounted after drawing). */
  _circadianCard(master) {
    const st = this._circadian[master.entry_id];
    const where = st?.place_name ? ` · the sun of ${esc(st.place_name)}` : "";
    const state = !st || st.failed ? "" : st.enabled ? (st.error ? ` · not running: ${esc(st.error)}` : ` · on${where}`) : " · off";
    return `
      <section class="card">
        <div class="card-head">
          ${sunSvg("head-icon")}
          <div class="grow"><h2>Circadian profiles</h2><div class="sub">${esc(master.name)}${state}</div></div>
        </div>
        <div class="circ-host" data-entry="${esc(master.entry_id)}"></div>
      </section>`;
  }

  _mountCircadian() {
    for (const host of this.shadowRoot.querySelectorAll(".circ-host")) {
      const entry = host.dataset.entry;
      let editor = this._circEditors[entry];
      if (!editor) {
        editor = this._circEditors[entry] = document.createElement("netroni-circadian");
        editor.onStatus = (status) => {
          this._circadian[entry] = { ...status, places: this._circadian[entry]?.places, home_name: this._circadian[entry]?.home_name };
          editor.status = this._circadian[entry];
        };
      }
      editor.hass = this._hass;
      editor.entry = entry;
      editor.master = this._master(entry);
      editor.admin = this._admin;
      host.appendChild(editor);
      if (editor.status !== this._circadian[entry]) editor.status = this._circadian[entry];
    }
  }

  _relaySection(master) {
    const entry = master.entry_id;
    const status = this._relay[entry];
    let body;
    if (!status) body = `<div class="empty small">Loading…</div>`;
    else if (status.failed) body = this._banner("warn", "mdi:alert-outline", `Access from outside the home could not be read: ${esc(status.failed)}`);
    else {
      const lock = this._admin ? "" : "disabled";
      const lines = [];
      if (status.enabled) {
        if (status.paired === false) lines.push("Pair an app at home first.");
        else if (!status.connected) lines.push(`Not reachable${status.error ? `: ${esc(status.error)}` : ""}. Retrying…`);
        else if (status.apps?.length) lines.push(`In use from outside: ${status.apps.map(esc).join(", ")}.`);
        else lines.push("Reachable from outside the home.");
      }
      body = `
        <div class="set-row">
          <div class="grow"><div>Access from outside the home</div><div class="sub">Lets the Netroni apps control this XP-Master from anywhere, through the Visiolite relay. Every app paired with it can use this. The connection stays encrypted from the app to the XP-Master: the relay can't read it.</div></div>
          <label class="tw"><input type="checkbox" data-action="relay-enabled" data-entry="${entry}" ${status.enabled ? "checked" : ""} ${lock}><span class="switch"></span></label>
        </div>
        ${lines.length ? `<div class="sub pad">${lines.join(" ")}</div>` : ""}`;
    }
    return `<h4>From outside the home</h4>${body}`;
  }

  async _setRelay(entry, enabled) {
    try {
      this._relay[entry] = await this._call({ type: "netroni/relay_set", entry_id: entry, enabled });
    } catch {}
    this._renderMain(); // also puts the switch back when the change was refused
  }

  /** One Pro Mode for Art-Net and sACN (kept with Art-Net's settings). */
  _proModeSection(master) {
    const entry = master.entry_id;
    const status = this._artnet[entry];
    if (!status || status.failed) return "";
    const sacn = this._sacn[entry];
    const inUse = status.enabled || (sacn && !sacn.failed && sacn.enabled);  // nothing to act on while both are off
    const lock = this._admin && inUse ? "" : "disabled";
    return `
      <h4>Pro Mode</h4>
      <div class="set-row ${inUse ? "" : "muted"}">
        <div class="grow"><div>Pro Mode</div><div class="sub">For installations where Art-Net or sACN changes the light levels often. The XP-Minis then save their levels at most every 5 minutes, which spares their memory. When off, every change is saved right away, as with the app.${inUse ? "" : " Takes effect once Art-Net or sACN is on."}</div></div>
        <label class="tw"><input type="checkbox" data-action="artnet-pro" data-entry="${entry}" ${status.pro_mode ? "checked" : ""} ${lock}><span class="switch"></span></label>
      </div>`;
  }

  /** XP-Masters this Home Assistant runs on (remote access is set up there, not from a paired one). */
  _localMasters() {
    return (this._data?.masters || []).filter((m) => !m.remote);
  }

  _updateCountdowns() {
    let closed = false;
    for (const [entry, closesAt] of Object.entries(this._windowClosesAt)) {
      const left = Math.max(0, Math.round((closesAt - Date.now()) / 1000));
      const el = this.shadowRoot.getElementById(`countdown-${entry}`);
      if (el) el.textContent = left ? `The code works for another ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}.` : "The pairing window is closing…";
      if (!left) closed = true;
    }
    if (closed && this._ticks % 2 === 0) this._refreshMatter(); // pick up the closed window quickly
  }

  // --- DMX monitor ---------------------------------------------------------------------------

  _startDmxPoll() {
    this._stopDmxPoll();
    this._refreshDmx();
    this._dmxTimer = setInterval(() => this._refreshDmx(), DMX_POLL_MS);
  }

  _stopDmxPoll() {
    clearInterval(this._dmxTimer);
    this._dmxTimer = null;
  }

  async _refreshDmx() {
    if (this._dmxBusy || !this._hass) return; // a slow answer: skip a beat rather than pile up requests
    this._dmxBusy = true;
    const hadTab = this._hasDmx;
    try {
      for (const master of this._xpMasters) {
        const prev = this._dmx[master.entry_id];
        let snap;
        try {
          snap = await this._hass.callWS({ type: "netroni/dmx_snapshot", entry_id: master.entry_id });
        } catch (err) {
          snap = { output: false, error: err.message || String(err) };
        }
        snap.at = Date.now();
        if (prev?.output && snap.output && snap.at > prev.at) {
          const fps = ((snap.frames - prev.frames) * 1000) / (snap.at - prev.at);
          snap.fps = prev.fps == null ? fps : prev.fps * 0.7 + fps * 0.3; // smoothed
        }
        this._dmx[master.entry_id] = snap;
      }
    } finally {
      this._dmxBusy = false;
    }
    if (this._tab === "dmx") {
      if (this._dmxSignature() !== this._dmxSig) this._renderMain();
      else this._updateDmx();
    } else if (this._hasDmx !== hadTab) {
      this._renderMain();
    }
  }

  get _hasDmx() {
    return Object.values(this._dmx).some((snap) => snap.output);
  }

  /** The grid's layout: which masters send, their XP-Mini blocks, resolution and fixed slots. */
  _dmxSignature() {
    return JSON.stringify(
      (this._data?.masters || []).map((m) => {
        const snap = this._dmx[m.entry_id] || {};
        return [m.entry_id, snap.output, snap.error, snap.fixed, (snap.blocks || []).map((b) => [b.dmx_start, b.dmx_resolution, b.name])];
      })
    );
  }

  _selectSlot(entry, addr) {
    this._dmxSel = `${entry}|${addr}`;
    this.shadowRoot.querySelectorAll(".dmx-cell.sel").forEach((el) => el.classList.remove("sel"));
    this.shadowRoot.getElementById(`dmx-${entry}-${addr}`)?.classList.add("sel");
    this._updateDmx();
  }

  _dmxValue(value) {
    return this._dmxPct ? `${Math.round((value / 255) * 100)} %` : String(value);
  }

  /** Who sets a slot: a fixed value, an XP-Mini output (and the light on it), or nobody. */
  _slotOwner(master, snap, addr) {
    if (snap.fixed?.[addr] != null) return "Fixed value (--dmx-fixed)";
    const block = (snap.blocks || []).find((b) => addr >= b.dmx_start && addr < b.dmx_start + dmxSize(b.dmx_resolution));
    if (!block) return "Not used";
    const offset = addr - block.dmx_start;
    const bits16 = block.dmx_resolution === 16;
    const output = bits16 ? offset >> 1 : offset;
    const port = (output >> 1) + 1;
    const side = output % 2 ? "B" : "A";
    const lights = master.lights.filter((l) => l.mini_uid === block.uid);
    const light = lights.find((l) => l.key === `port${port}${side.toLowerCase()}`) || lights.find((l) => l.key === `port${port}t`);
    let text = `${esc(block.name)} · Port ${port}${side}`;
    if (bits16) text += offset % 2 ? " fine" : " coarse";
    const tw = light?.key.endsWith("t");
    if (light && (light.name || tw)) text += ` · ${esc(light.name || light.default_name)}`; // the default name repeats the port
    if (tw) text += ` (${side === "A" ? "warm" : "cool"} white)`;
    return text;
  }

  /** Refresh values, status and the info line in place: the grid stays, so no flicker and the hover is kept. */
  _updateDmx() {
    if (this._tab !== "dmx") return;
    const [selEntry, selAddr] = (this._dmxSel || "").split("|");
    for (const master of this._data?.masters || []) {
      const entry = master.entry_id;
      const snap = this._dmx[entry];
      const cells = this.shadowRoot.getElementById(`dmx-grid-${entry}`)?.children;
      if (!snap?.output || !cells) continue;
      for (let i = 0; i < DMX_SLOTS; i++) {
        const value = snap.slots[i];
        const cell = cells[i];
        if (cell._v === value) continue;
        cell._v = value;
        cell.style.background = value ? `rgba(var(--rgb-primary-color, 3, 169, 244), ${(0.15 + (0.85 * value) / 255).toFixed(3)})` : "";
        cell.classList.toggle("on", value > 0);
      }
      const status = this.shadowRoot.getElementById(`dmx-status-${entry}`);
      if (status) status.innerHTML = this._dmxStatus(snap);
      const info = this.shadowRoot.getElementById(`dmx-info-${entry}`);
      if (info) {
        info.innerHTML =
          selEntry === entry
            ? `<b>Channel ${selAddr}</b> · ${this._dmxValue(snap.slots[selAddr - 1])} · ${this._slotOwner(master, snap, Number(selAddr))}`
            : `<span class="sub">Point at a channel (or tap it) to see its value and what sets it.</span>`;
      }
    }
  }

  _dmxStatus(snap) {
    const rate = snap.fps != null ? `${Math.round(snap.fps)} frames/s` : `${snap.rate} frames/s`;
    const fixed = Object.entries(snap.fixed || {}).map(([a, v]) => `${a} = ${v}`).join(", ");
    const chip = snap.bridge?.connected === false
      ? this._chip(false, "", "No bridge connected") // e.g. no BRIDGE Pico on the bench
      : this._chip(!snap.errors, "Sending", "Frames failing");
    return `${chip}
      ${this._fact("Port", esc(snap.device))}
      ${this._fact("Rate", rate)}
      ${this._fact("Fixed", fixed || "none")}`;
  }

  _dmxCard(master) {
    const snap = this._dmx[master.entry_id];
    const unit = snap?.output
      ? `<select class="dmx-unit" data-action="dmx-unit" title="Show values as">
          <option value="raw" ${this._dmxPct ? "" : "selected"}>0–255</option>
          <option value="pct" ${this._dmxPct ? "selected" : ""}>%</option></select>`
      : "";
    const head = `
      <div class="card-head">
        <ha-icon class="head-icon" icon="mdi:knob"></ha-icon>
        <div class="grow"><h2>DMX Output</h2><div class="sub">${esc(master.name)} · Universe 1</div></div>
        ${unit}
      </div>`;
    if (!snap) return `<section class="card">${head}<div class="empty small">Loading…</div></section>`;
    if (!snap.output) {
      const why = snap.error ? esc(snap.error) : `This ${esc(master.product || "XP-Master")} doesn't send DMX itself.`;
      return `<section class="card">${head}<div class="sub pad">${why}</div></section>`;
    }
    const entry = master.entry_id;
    // Each line of 16 channels: its first channel, and the XP-Minis whose blocks start on it.
    let labels = "";
    for (let row = 1; row <= DMX_SLOTS; row += DMX_ROW) {
      const names = (snap.blocks || [])
        .filter((b) => b.dmx_start >= row && b.dmx_start < row + DMX_ROW)
        .sort((a, b) => a.dmx_start - b.dmx_start)
        .map((b) => (b.dmx_start === row ? esc(b.name) : `${b.dmx_start} ${esc(b.name)}`));
      labels += `<div class="dmx-label" title="${names.join(" · ")}">${row}${names.length ? ` <span>${names.join(" · ")}</span>` : ""}</div>`;
    }
    let cells = "";
    for (let addr = 1; addr <= DMX_SLOTS; addr++) {
      const fixed = snap.fixed?.[addr] != null ? " fixed" : "";
      const sel = this._dmxSel === `${entry}|${addr}` ? " sel" : "";
      cells += `<div class="dmx-cell${fixed}${sel}" id="dmx-${entry}-${addr}" data-action="dmx-slot" data-entry="${entry}" data-addr="${addr}"></div>`;
    }
    return `
      <section class="card">
        ${head}
        <div class="facts dmx-status" id="dmx-status-${entry}">${this._dmxStatus(snap)}</div>
        <div class="dmx">
          <div class="dmx-labels">${labels}</div>
          <div class="dmx-grid" id="dmx-grid-${entry}">${cells}</div>
        </div>
        <div class="dmx-info" id="dmx-info-${entry}"></div>
        <div class="dmx-legend sub">
          <span><i class="dmx-cell on" style="background: rgba(var(--rgb-primary-color, 3, 169, 244), .6)"></i>Value: the brighter, the higher</span>
          <span><i class="dmx-cell fixed"></i>Fixed value</span>
          <span><i class="dmx-cell"></i>Zero or not used</span>
        </div>
      </section>`;
  }

  // --- lookups ------------------------------------------------------------------------------

  _master(entry) {
    return this._data?.masters.find((m) => m.entry_id === entry);
  }

  _mini(entry, uid) {
    return this._master(entry)?.minis.find((m) => m.uid === uid);
  }

  _miniName(master, uid) {
    return master?.minis.find((m) => m.uid === uid)?.name || uid;
  }

  // --- closed cards (Overview tab) ------------------------------------------------------

  _masterKey(master) {
    return `master:${master.master_id}`;
  }

  _miniKey(master, uid) {
    return `mini:${master.master_id}/${uid}`;
  }

  _setCollapsed(keys, closed) {
    for (const key of keys) {
      if (closed) this._collapsed.add(key);
      else this._collapsed.delete(key);
    }
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...this._collapsed]));
    } catch (_err) {
      // private window or storage blocked: closed until the page is reloaded
    }
    this._renderMain();
  }

  /** Open an XP-Mini's card and its XP-Master's (without drawing: the caller does). */
  _openCards(master, uid) {
    const keys = [this._masterKey(master), this._miniKey(master, uid)].filter((k) => this._collapsed.has(k));
    if (!keys.length) return;
    for (const key of keys) this._collapsed.delete(key);
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...this._collapsed]));
    } catch (_err) {}
  }

  _chevron(key, label) {
    const open = !this._collapsed.has(key);
    return `<button class="icon-btn small chevron" data-action="collapse" data-key="${esc(key)}" aria-expanded="${open}"
      title="${open ? "Hide" : "Show"} ${label}"><ha-icon icon="${open ? "mdi:chevron-down" : "mdi:chevron-right"}"></ha-icon></button>`;
  }

  /** On a closed XP-Mini card, instead of its ports: "8 lights · 2 on". */
  _miniSummary(master, mini) {
    const lights = master.lights.filter((l) => l.mini_uid === mini.uid);
    const states = lights.map((l) => this._hass.states[l.entity_id]?.state);
    const on = states.filter((s) => s === "on").length;
    let text = `${lights.length} ${lights.length === 1 ? "light" : "lights"}`;
    if (!mini.online || states.every((s) => !s || s === "unavailable")) text += " · unavailable";
    else text += on ? ` · <b>${on} on</b>` : " · all off";
    return `<div class="summary sub">${text}</div>`;
  }

  // --- rendering ----------------------------------------------------------------------------

  _renderMain() {
    const main = this.shadowRoot.getElementById("main");
    if (!main || !this._hass) return;
    if (Object.values(this._circEditors).some((e) => e.dragging)) return; // a point being dragged: after it
    const scroll = this.shadowRoot.querySelector(".content")?.scrollTop;
    main.innerHTML = `
      <div class="toolbar">
        ${this._narrow ? `<button class="icon-btn" data-action="menu" title="Menu"><ha-icon icon="mdi:menu"></ha-icon></button>` : ""}
        <ha-icon class="logo" icon="netroni:logo"></ha-icon>
        <div class="title">Netroni</div>
      </div>
      <div class="tabs">
        ${this._tabButton("installation", "Overview")}
        ${this._tabButton("groups", "Groups")}
        ${this._tabButton("scenes", "Scenes")}
        ${this._xpMasters.length ? this._tabButton("circadian", "Circadian") : ""}
        ${this._xpMasters.length ? this._tabButton("matter", "Matter") : ""}
        ${this._localMasters().length ? this._tabButton("remote", "Remote Access") : ""}
        ${this._tabButton("settings", "Settings")}
        ${this._hasDmx || this._tab === "dmx" ? this._tabButton("dmx", "DMX Output") : ""}
      </div>
      <div class="content"><div class="inner">${this._body()}</div></div>`;
    if (this._tab === "circadian") this._mountCircadian();
    if (scroll) this.shadowRoot.querySelector(".content").scrollTop = scroll;
    if (this._tab === "matter") this._updateCountdowns();
    if (this._focusMini && this._tab === "installation" && this._data) {
      const id = `mini-${this._focusMini}`;
      if (this.shadowRoot.getElementById(id)) {
        this._focused = this._focusMini; // highlighted from now on (the card is drawn with it)
        this._focusMini = null;
        this.shadowRoot.getElementById(id).classList.add("focused");
        // Look the card up again: the panel may have been drawn anew in between.
        setTimeout(() => this.shadowRoot.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
      }
    }
    if (this._tab === "dmx") {
      this._dmxSig = this._dmxSignature();
      this._updateDmx();
    }
  }

  _tabButton(tab, label) {
    return `<button class="tab ${this._tab === tab ? "active" : ""}" data-action="tab" data-tab="${tab}">${label}</button>`;
  }

  _body() {
    if (this._error) return this._banner("error", "mdi:alert-circle-outline", esc(this._error));
    if (!this._data) return `<div class="empty">Loading…</div>`;
    if (!this._data.masters.length) {
      return `<div class="empty">No XP-Master is connected. Add one in Settings → Devices &amp; services.</div>`;
    }
    if (this._tab === "matter") return this._xpMasters.map((m) => this._matterCard(m)).join("");
    if (this._tab === "remote") return this._localMasters().map((m) => this._remoteCard(m)).join("");
    if (this._tab === "groups") return this._data.masters.map((m) => this._groupsCard(m)).join("");
    if (this._tab === "scenes") return this._data.masters.map((m) => this._scenesCard(m)).join("");
    if (this._tab === "circadian") return this._xpMasters.map((m) => this._circadianCard(m)).join("");
    if (this._tab === "dmx") return this._xpMasters.map((m) => this._dmxCard(m)).join("");
    if (this._tab === "settings") return this._data.masters.map((m) => this._settingsCard(m)).join("");
    const minis = this._data.masters.reduce((n, m) => n + m.minis.length, 0);
    const bar = minis
      ? `<div class="fold-bar">
          <button class="btn secondary small" data-action="collapse-all" title="Show only the XP-Masters">Collapse all</button>
          <button class="btn secondary small" data-action="expand-all" ${this._collapsed.size ? "" : "disabled"}>Expand all</button>
        </div>`
      : "";
    return bar + this._data.masters.map((m) => this._installation(m)).join("");
  }

  _banner(kind, icon, html, action = "") {
    return `<div class="banner ${kind}"><ha-icon icon="${icon}"></ha-icon><div class="grow">${html}</div>${action}</div>`;
  }

  _chip(ok, yes, no) {
    return `<span class="chip ${ok ? "ok" : "bad"}"><span class="dot"></span>${ok ? yes : no}</span>`;
  }

  _fact(label, value) {
    return `<div class="fact"><div class="fact-label">${label}</div><div class="fact-value">${value}</div></div>`;
  }

  _installation(master) {
    const tw = master.minis.reduce((n, m) => n + m.pairs.length, 0);
    const switches = master.minis.filter(isSwitch);
    const actuators = master.minis.filter(isKnx);
    const xpMinis = master.minis.length - switches.length - actuators.length;
    const offline = master.minis.filter((m) => !m.online && isXpMini(m)).length;
    const switchesOffline = switches.filter((m) => !m.online).length;
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    // Coming from an XP-Mini's device page: that one is shown, whatever was closed.
    if (this._focusMini && master.minis.some((m) => m.uid === this._focusMini)) this._openCards(master, this._focusMini);
    const key = this._masterKey(master);
    const closed = this._collapsed.has(key);
    const hidden = closed && master.minis.length
      ? `<button class="summary link" data-action="collapse" data-key="${esc(key)}">${[
          xpMinis || !switches.length ? count(xpMinis, "XP-Mini", "XP-Minis") : "",
          switches.length ? count(switches.length, "X-PoE switch", "X-PoE switches") : "",
          actuators.length ? count(actuators.length, "KNX actuator", "KNX actuators") : "",
        ].filter(Boolean).join(" and ")} hidden · show</button>`
      : "";
    const head = `
      <section class="card">
        <div class="card-head">
          ${this._chevron(key, "its XP-Minis")}
          <ha-icon class="head-icon" icon="netroni:logo"></ha-icon>
          <div class="grow fold" data-action="collapse" data-key="${esc(key)}">
            <h2>${esc(master.name)}</h2>
            <div class="sub">${esc(master.product || "XP-Master")} · ${esc(master.master_id)}${master.area ? ` · ${esc(master.area)}` : ""}</div>
          </div>
          ${this._chip(master.connected, "Connected", "Not connected")}
          ${master.device_id ? this._deviceLink(master.device_id) : ""}
        </div>
        <div class="facts">
          ${this._fact("Address", esc(master.host))}
          ${this._fact("XP-Minis", `${xpMinis}${offline ? ` <span class="warn-text">(${offline} offline)</span>` : ""}`)}${switches.length
            ? this._fact("X-PoE switches", `${switches.length}${switchesOffline ? ` <span class="warn-text">(${switchesOffline} offline)</span>` : ""}`) : ""}
          ${master.link ? this._fact("XP-Link", !master.link.connected ? `<span class="warn-text">offline</span>`
            : master.link.trunk_state === "up" && master.link.trunk_speed ? `trunk ${master.link.trunk_speed >= 1e6 ? `${master.link.trunk_speed / 1e6} Mbit/s` : `${master.link.trunk_speed / 1e3} kbit/s`}`
            : "trunk not up") : ""}
          ${this._fact("Lights", master.lights.length)}
          ${this._fact("Tunable-white ports", tw)}
          ${this._fact("Firmware", this._firmware(master))}
        </div>
        ${hidden}
      </section>`;
    // By DMX start address, as a console is patched; one without an address (DMX full) last.
    const byDmx = [...master.minis].sort((a, b) => (a.dmx_start || Infinity) - (b.dmx_start || Infinity));
    const found = this._foundCard(master); // switches that need you: shown also while the cards are closed
    return closed ? head + found : head + found + byDmx.map((mini) => this._miniCard(master, mini)).join("");
  }

  /** The X-PoE switches the XP-Master has seen and could not add, each with why and what you can do. */
  _foundCard(master) {
    const found = master.xpoe_found || [];
    if (!found.length) return "";
    const rows = found
      .map((f) => {
        const data = `data-entry="${master.entry_id}" data-mac="${esc(f.mac)}"`;
        let button = "";
        if (this._admin && f.reason === "needs_login") button = `<button class="btn" data-action="xpoe-add-login" ${data}>Enter login…</button>`;
        if (this._admin && f.reason === "removed") button = `<button class="btn secondary" data-action="xpoe-add-again" ${data}>Add again</button>`;
        return `
          <div class="set-row">
            <div class="grow"><div>${esc(f.host || macText(f.mac))}</div>
              <div class="sub">${esc([macText(f.mac), f.address].filter(Boolean).join(" · "))}</div>
              <div class="sub">${FOUND_TEXT[f.reason] || FOUND_TEXT.error}</div></div>
            ${button}
          </div>`;
      })
      .join("");
    return `
      <section class="card mini">
        <div class="card-head">
          ${XPOE_SVG}
          <div class="grow"><h3>X-PoE switches found</h3>
            <div class="sub">X-PoE switches on the network are added automatically. ${found.length === 1 ? "This switch" : "These switches"} could not be added yet.</div></div>
        </div>
        ${rows}
      </section>`;
  }

  /** An X-PoE switch's card: its ports as an XP-Mini's, with what a switch has to show (no DMX, no update of ours). */
  _switchCard(master, mini) {
    const ports = Array.from({ length: master.ports_per_mini }, (_, i) => this._port(master, mini, i + 1)).join("");
    const data = `data-entry="${master.entry_id}" data-uid="${esc(mini.uid)}"`;
    const x = mini.xpoe;
    const name = esc(mini.name);
    const remove = this._admin ? `<button class="btn danger" data-action="remove" ${data}>Remove X-PoE switch</button>` : "";
    let banner = "";
    if (x.problem === "certificate") {
      banner = this._banner("warn", "mdi:shield-alert-outline",
        `<b>The security certificate of ${name} has changed.</b> Communication with it has stopped and its lights cannot be controlled. If the switch was replaced or reset, trust the new certificate.`,
        this._admin ? `<button class="btn" data-action="xpoe-trust" ${data}>Trust it…</button>` : "");
    } else if (x.problem === "login") {
      banner = this._banner("warn", "mdi:key-alert-outline",
        `<b>${name} requires a new login.</b> Its login was changed, so it cannot be reached and its lights cannot be controlled. Enter the new login to reconnect it.`,
        this._admin ? `<button class="btn" data-action="xpoe-login" ${data}>Enter login…</button>` : "");
    } else if (x.problem === "address") {
      banner = this._banner("warn", "mdi:lan-disconnect",
        `<b>Another switch responds at the address of ${name}.</b> Control of its lights has stopped. ${name} will be found again automatically when it is back on the network.`, remove);
    } else if (!mini.online) {
      banner = this._banner("warn", "mdi:lan-disconnect",
        `<b>${name} is offline.</b> Cannot be reached, so its lights cannot be controlled. Check that the switch has power and that its network cable is connected.`, remove);
    }
    const gear = this._admin
      ? `<button class="icon-btn" data-action="mini-actions" ${data} title="Details or remove"><ha-icon icon="mdi:cog-outline"></ha-icon></button>`
      : "";
    const key = this._miniKey(master, mini.uid);
    const closed = this._collapsed.has(key);
    return `
      <section class="card mini ${mini.online ? "" : "offline"} ${this._focused === mini.uid ? "focused" : ""}" id="mini-${esc(mini.uid)}">
        <div class="card-head">
          ${this._chevron(key, "its ports")}
          ${XPOE_SVG}
          <div class="grow fold" data-action="collapse" data-key="${esc(key)}">
            <h3>${name}</h3>
            <div class="sub">X-PoE switch${mini.area ? ` · ${esc(mini.area)}` : ""}</div>
          </div>
          ${gear}
          ${this._chip(mini.online, "Online", "Offline")}
          ${mini.device_id ? this._deviceLink(mini.device_id) : ""}
        </div>
        <div class="facts">${this._switchFacts(mini)}
          ${this._fact("Tunable-white ports", mini.pairs.length ? mini.pairs.map((p) => `${p}T`).join(", ") : "none")}
        </div>
        ${banner}
        ${closed ? this._miniSummary(master, mini) : `<div class="ports">${ports}</div>`}
      </section>`;
  }

  /** What a switch says about itself: its model, firmware, MAC address and its name on the network (mDNS). */
  _switchFacts(mini) {
    const x = mini.xpoe;
    return `
          ${this._fact("Model", `X-PoE${x.model ? ` (${esc(x.model)})` : ""}`)}
          ${this._fact("Firmware", esc(x.firmware || mini.firmware || "—"))}
          ${this._fact("MAC address", esc(macText(x.mac) || "—"))}
          ${this._fact("Name on the network", esc(x.host || "—"))}`;
  }

  /** An XP-Mini's firmware, as the XP-Master's: an update available, or how it is going. */
  _miniFirmware(mini) {
    const firmware = esc(mini.firmware || "—");
    let extra = "";
    if (mini.update_state === "receiving") extra = `updating… ${mini.update_progress || 0} %`;
    else if (mini.update_state === "restarting") extra = "restarting…";
    else if (mini.update_state === "failed" && mini.update_available) extra = "update failed";
    else if (mini.update_available) extra = `${esc(mini.update_available)} available`;
    if (!extra) return firmware;
    const label = mini.firmware_entity
      ? `<a class="fact-link" data-action="more-info" data-entity="${esc(mini.firmware_entity)}">${extra}</a>`
      : extra;
    return `${firmware} · ${label}`;
  }

  _firmware(master) {
    const release = master.release ? esc(master.release) : "—";
    let extra = "";
    if (master.update_state === "downloading" || master.update_state === "installing") extra = "updating…";
    else if (master.update_state === "failed") extra = "update failed";
    else if (master.update_available) extra = `${esc(master.update_available)} available`;
    if (!extra) return release;
    const label = master.firmware_entity
      ? `<a class="fact-link" data-action="more-info" data-entity="${esc(master.firmware_entity)}">${extra}</a>`
      : extra;
    return `${release} · ${label}`;
  }

  _deviceLink(deviceId) {
    return `<button class="icon-btn" data-action="device" data-device="${esc(deviceId)}" title="Open the device page"><ha-icon icon="mdi:open-in-new"></ha-icon></button>`;
  }

  _miniCard(master, mini) {
    if (isSwitch(mini)) return this._switchCard(master, mini);
    if (isKnx(mini)) return this._knxCard(master, mini);
    const ports = Array.from({ length: master.ports_per_mini }, (_, i) => this._port(master, mini, i + 1)).join("");
    const data = `data-entry="${master.entry_id}" data-uid="${esc(mini.uid)}"`;
    const spares = master.minis.filter((m) => m.online && m.uid !== mini.uid && isXpMini(m)); // a switch replaces no XP-Mini
    const offline = !mini.online
      ? this._banner(
          "warn",
          "mdi:lan-disconnect",
          `<b>${esc(mini.name)} is offline.</b> It no longer answers so its lights can't be controlled. Check its cable and power supply.`,
          this._admin
            ? (spares.length ? `<button class="btn" data-action="replace" ${data}>Replace…</button> ` : "") +
                `<button class="btn danger" data-action="remove" ${data}>Remove XP-Mini</button>`
            : ""
        )
      : "";
    const gear = this._admin
      ? `<button class="icon-btn" data-action="mini-actions" ${data} title="Restart, factory reset, replace or remove"><ha-icon icon="mdi:cog-outline"></ha-icon></button>`
      : "";
    const key = this._miniKey(master, mini.uid);
    const closed = this._collapsed.has(key);
    return `
      <section class="card mini ${mini.online ? "" : "offline"} ${this._focused === mini.uid ? "focused" : ""}" id="mini-${esc(mini.uid)}">
        <div class="card-head">
          ${this._chevron(key, "its ports")}
          <ha-icon class="head-icon mini-icon" icon="netroni:xp-mini"></ha-icon>
          <div class="grow fold" data-action="collapse" data-key="${esc(key)}">
            <h3>${esc(mini.name)}</h3>
            <div class="sub">XP-Mini · ${esc(mini.hardware_uid || mini.uid)}${mini.area ? ` · ${esc(mini.area)}` : ""}</div>
          </div>
          ${gear}
          ${this._chip(mini.online, "Online", "Offline")}
          ${mini.device_id ? this._deviceLink(mini.device_id) : ""}
        </div>
        <div class="facts">
          ${this._fact("DMX", `${dmxRange(mini.dmx_start, mini.dmx_resolution || 8)} · ${mini.dmx_resolution || 8}-bit`)}
          ${this._miniUniverse(master, mini)}
          ${this._fact("Firmware", this._miniFirmware(mini))}
          ${this._fact("Tunable-white ports", mini.pairs.length ? mini.pairs.map((p) => `${p}T`).join(", ") : "none")}
        </div>
        ${offline}
        ${closed ? this._miniSummary(master, mini) : `<div class="ports">${ports}</div>`}
      </section>`;
  }

  _port(master, mini, port) {
    const lights = master.lights.filter((l) => l.mini_uid === mini.uid && portOf(l) === port).sort((a, b) => a.key.localeCompare(b.key));
    const tw = mini.pairs.includes(port);
    const hl = this._identified.get(`${master.entry_id}|${mini.uid}|${port}`);
    const data = `data-entry="${master.entry_id}" data-uid="${esc(mini.uid)}" data-port="${port}"`;
    return `
      <div class="port ${hl ? "identified" : ""}" id="port-${esc(mini.uid)}-${port}">
        <div class="port-head">
          <span class="port-name">Port ${port}</span>
          ${hl ? `<span class="hl-note">Identified</span>` : ""}
          <button class="icon-btn small" data-action="identify" ${data} ${mini.online ? "" : "disabled"}
            title="Identify: flash Port ${port}A and ${port}B"><ha-icon icon="mdi:flash-outline"></ha-icon></button>
        </div>
        ${lights.map((l) => this._light(master, l, hl)).join("")}
        <div class="tw-row">
          <label class="tw ${this._admin ? "" : "readonly"}" title="${this._admin ? "One light: A warm white, B cool white" : "Only an administrator can change this"}">
            <input type="checkbox" data-action="tw" ${data} ${tw ? "checked" : ""} ${this._admin ? "" : "disabled"}>
            <span class="switch"></span>Tunable white
          </label>
          ${tw ? this._rangeChip(master, mini, port, data) : ""}
        </div>
      </div>`;
  }

  _cctRange(master, mini, port) {
    const light = master.lights.find((l) => l.mini_uid === mini.uid && l.key === `port${port}t`);
    return light?.min_kelvin && light?.max_kelvin ? [light.min_kelvin, light.max_kelvin] : CCT_DEFAULT;
  }

  _rangeChip(master, mini, port, data) {
    const range = this._cctRange(master, mini, port);
    const custom = range[0] !== CCT_DEFAULT[0] || range[1] !== CCT_DEFAULT[1];
    const light = master.lights.find((l) => l.mini_uid === mini.uid && l.key === `port${port}t`);
    const follows = this._follows(master.entry_id, light?.id);
    const label = cctLabel(range) + (follows ? this._sunIcon(master.entry_id, light.id, follows) : "");
    return this._admin
      ? `<button class="range ${custom ? "custom" : ""}" data-action="cct" ${data} title="Colour range of the strip on Port ${port}">${label}</button>`
      : `<span class="range ${custom ? "custom" : ""}" title="Colour range of the strip on Port ${port}">${label}</span>`;
  }

  _light(master, light, hl) {
    const st = this._hass.states[light.entity_id];
    const unavailable = !st || st.state === "unavailable";
    const on = st?.state === "on";
    let state = unavailable ? "Unavailable" : on ? "On" : "Off";
    if (on && st.attributes.brightness) state = `${Math.round(st.attributes.brightness / 2.55)} %`;
    // In a group that switched it on or set it last (follows_level; an older XP-Master doesn't say:
    // every light follows): it gives out its own brightness × the group's level, as the app shows.
    let levelLine = "";
    const group = light.group && (master.groups || []).find((g) => g.id === light.group);
    if (on && group && st.attributes.follows_level !== false) {
      const own = Number(st.attributes.brightness ?? 255) || 255;
      const level = Number(this._hass.states[group.entity_id]?.attributes.brightness ?? 255) || 255;
      const out = st.attributes.output_brightness ?? Math.round((own * level) / 255);
      const pct = (v) => `${Math.round((v / 255) * 100)} %`;
      state = pct(out);
      levelLine = `<div class="light-sub">${pct(own)} × ${esc(group.name)} ${pct(level)}</div>`;
    }
    if (on && light.kind === "tunable_white" && st.attributes.color_temp_kelvin) state += ` · ${st.attributes.color_temp_kelvin} K`;
    const marked = hl && hl.lightIds.includes(light.id);
    const icon = light.kind === "tunable_white" ? "mdi:lightbulb-on-outline" : "mdi:lightbulb-outline";
    const edit = this._admin
      ? `<button class="icon-btn small" data-action="edit" data-entry="${master.entry_id}" data-light="${esc(light.id)}" title="Name and area"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>`
      : "";
    return `
      <div class="light ${on ? "on" : ""} ${unavailable ? "unavailable" : ""} ${marked ? "marked" : ""}">
        <button class="lamp" data-action="toggle" data-entity="${esc(light.entity_id)}" ${unavailable ? "disabled" : ""}
          title="${on ? "Turn off" : "Turn on"}"><ha-icon icon="${icon}"></ha-icon></button>
        <div class="light-text" data-action="more-info" data-entity="${esc(light.entity_id)}" title="Brightness and colour">
          <div class="light-name ${light.name ? "" : "unnamed"}">${esc(light.name || light.default_name)}</div>
          <div class="light-sub">${tagOf(light)} · ${esc(light.area || "No area")} · ${state}${this._profileTag(master.entry_id, "lights", light.id)}</div>
          ${levelLine}${this._groupChip(master, light)}${this._sceneChips(master, light)}
        </div>
        ${edit}
      </div>`;
  }

  /** Under a light that is in a group: the group's name; a click opens it in the Groups tab. */
  _groupChip(master, light) {
    const group = light.group && (master.groups || []).find((g) => g.id === light.group);
    if (!group) return "";
    return `<button class="group-chip" data-action="goto-group" data-entry="${master.entry_id}" data-group="${esc(group.id)}"
      title="In the group ${esc(group.name)}: open it"><ha-icon icon="mdi:lightbulb-group-outline"></ha-icon>${esc(group.name)}</button>`;
  }

  /** Under a light that is in scenes, itself or through its group: their names; a click opens one in the Scenes tab. */
  _sceneChips(master, light) {
    return (master.scenes || [])
      .filter((s) => s.entries.some((e) => e.light === light.id || (e.group && e.group === light.group)))
      .map((s) => {
        const st = this._circadian[master.entry_id];
        const profile = st && !st.failed && (st.profiles || []).find((p) => (p.scenes || []).includes(s.id));
        return `<button class="group-chip" data-action="goto-scene" data-entry="${master.entry_id}" data-scene="${esc(s.id)}"
        title="In the scene ${esc(s.name)}${profile ? `, with the circadian profile ${esc(profile.name)}` : ""}: open it"><ha-icon icon="mdi:palette-outline"></ha-icon>${esc(s.name)}</button>`;
      })
      .join("");
  }

  _groupsCard(master) {
    const groups = master.groups || [];
    const intro = groups.length
      ? ""
      : `<section class="card"><div class="card-head"><ha-icon class="head-icon" icon="mdi:lightbulb-group-outline"></ha-icon>
          <div class="grow"><h2>Groups</h2><div class="sub">${esc(master.name)} · Lights set together: each keeps its own brightness; switched on or set with the group, it gives out its brightness × the group's level, switched or set by itself just its brightness.</div></div></div>
          <div class="sub pad">No groups yet.</div></section>`;
    const add = this._admin
      ? `<div class="actions"><button class="btn" data-action="new-group" data-entry="${master.entry_id}">New group</button></div>`
      : "";
    // With several XP-Masters: each one's groups under its name, with room before the next one.
    const title = this._data.masters.length > 1 ? `<h2 class="master-title">${esc(master.name)}</h2>` : "";
    return `<div class="master-block">${title}${intro}${groups.map((g) => this._groupCard(master, g)).join("")}${add}</div>`;
  }

  _groupCard(master, group) {
    const gst = this._hass.states[group.entity_id];
    const groupLevel = Number(gst?.attributes.level ?? gst?.attributes.brightness ?? 255);
    const on = gst?.state === "on";
    const partly = gst?.attributes.partly_on === true;
    const members = group.members.map((id) => master.lights.find((l) => l.id === id)).filter(Boolean);
    const minis = new Set(members.map((l) => l.mini_uid)).size;
    const pct = (v) => `${Math.round((v / 255) * 100)} %`;
    const rows = members
      .map((light) => {
        const st = this._hass.states[light.entity_id];
        const unavailable = !st || st.state === "unavailable";
        const lit = st?.state === "on";
        const own = Number(st?.attributes.brightness ?? 0) || 0;
        // × the level only while the group switched it on or set it last (follows_level; an older
        // XP-Master doesn't say: every light follows); set alone, exactly its own brightness.
        const follows = st?.attributes.follows_level !== false;
        const out = lit ? Math.round((own * groupLevel) / 255) : 0;
        const mini = this._miniName(master, light.mini_uid);
        return `
          <div class="grow-row ${lit ? "on" : ""}">
            <button class="lamp" data-action="toggle" data-entity="${esc(light.entity_id)}" ${unavailable ? "disabled" : ""}><ha-icon icon="mdi:lightbulb-outline"></ha-icon></button>
            <div class="gr-name"><div class="light-name">${esc(light.name || light.default_name)}</div><div class="light-sub">${esc(mini)} · ${light.key.replace("port", "").toUpperCase()}</div></div>
            <input class="slider own" type="range" min="1" max="255" value="${own || 255}" data-action="dim" data-entity="${esc(light.entity_id)}" ${unavailable ? "disabled" : ""}>
            <div class="gr-pct">${unavailable ? "Unavailable" : !lit ? "Off" : follows ? `own ${pct(own)} → <b>${pct(out)}</b>` : `<b>${pct(own)}</b>`}</div>
          </div>`;
      })
      .join("");
    const edit = this._admin
      ? `<button class="btn secondary" data-action="edit-group" data-entry="${master.entry_id}" data-group="${esc(group.id)}">Edit</button>`
      : "";
    const target = this._gotoGroup === `${master.entry_id}|${group.id}` ? "target" : "";
    return `
      <section class="card group-card ${target}" id="group-${master.entry_id}-${esc(group.id)}">
        <div class="card-head">
          <ha-icon class="head-icon group-icon" icon="mdi:lightbulb-group-outline"></ha-icon>
          <div class="grow"><h3>${esc(group.name)}</h3>
            <div class="sub">Group · ${members.length} light${members.length === 1 ? "" : "s"}${minis > 1 ? ` on ${minis} XP-Minis` : ""} · ${esc(group.area || "No area")}${this._profileTag(master.entry_id, "groups", group.id)}</div></div>
          ${edit}
        </div>
        <div class="grow-row group-level ${on ? "on" : partly ? "partly" : ""}">
          <button class="lamp" data-action="toggle" data-entity="${esc(group.entity_id)}" ${gst ? "" : "disabled"}><ha-icon icon="mdi:lightbulb-group-outline"></ha-icon></button>
          <div class="gr-name"><div class="light-name"><b>Group</b></div><div class="light-sub">dims all members together</div></div>
          <input class="slider" type="range" min="1" max="255" value="${groupLevel}" data-action="dim" data-entity="${esc(group.entity_id)}" ${gst ? "" : "disabled"}>
          <div class="gr-pct"><b>${on ? pct(groupLevel) : partly ? `Partly on, ${pct(groupLevel)}` : "Off"}</b></div>
        </div>
        ${rows || `<div class="sub pad">No lights in this group. ${this._admin ? "Use Edit to add some." : ""}</div>`}
      </section>`;
  }

  _scenesCard(master) {
    const scenes = master.scenes || [];
    const title = this._data.masters.length > 1 ? `<h2 class="master-title">${esc(master.name)}</h2>` : "";
    if (!master.scenes_supported) {
      return `<div class="master-block">${title}<section class="card"><div class="card-head"><ha-icon class="head-icon" icon="mdi:palette-outline"></ha-icon>
        <div class="grow"><h2>Scenes</h2><div class="sub">${esc(master.name)} · Its software has no scenes yet: update it under Settings → Updates.</div></div></div></section></div>`;
    }
    const intro = scenes.length
      ? ""
      : `<section class="card"><div class="card-head"><ha-icon class="head-icon" icon="mdi:palette-outline"></ha-icon>
          <div class="grow"><h2>Scenes</h2><div class="sub">${esc(master.name)} · Lights and groups set together with one tap, on every XP-Mini at once, also without Home Assistant.</div></div></div>
          <div class="sub pad">No scenes yet.</div></section>`;
    const add = this._admin
      ? `<div class="actions"><button class="btn" data-action="new-scene" data-entry="${master.entry_id}">New scene</button></div>`
      : "";
    return `<div class="master-block">${title}${intro}${scenes.map((s) => this._sceneCard(master, s)).join("")}${add}${this._buttonsCard(master)}</div>`;
  }

  // --- buttons (X-Pack inputs) ---------------------------------------------------------------
  // An input keeps its action on the X-Pack: it works with no XP-Master and no Home Assistant.
  // A scene needs no button; a button is one way to trigger it (a schedule may be another).

  /** Its name, or "X-Pack AD2A" (its id's last 4), "X-Pack AD2A-2" for a unit replaced and connected again. */
  _packName(pack) {
    // A unit offered as a replacement: by the unit itself, never its "-2" id or a carried-over name.
    if (pack.replace_candidate) return `X-Pack ${(pack.hardware_uid || pack.uid).slice(-4)}`;
    if (pack.name) return pack.name;
    const m = /^(.*)-(\d+)$/.exec(pack.uid);
    return m ? `X-Pack ${m[1].slice(-4)}-${m[2]}` : `X-Pack ${pack.uid.slice(-4)}`;
  }

  /** "4 inputs · firmware 0.4.0", or "4 inputs" while offline (its chip says so). */
  _packSub(pack) {
    const parts = [`${pack.inputs.length} input${pack.inputs.length === 1 ? "" : "s"}`];
    if (pack.online) parts.push(`firmware ${pack.firmware || "?"}`);
    return parts.join(" · ");
  }

  /** What waits for it, shown in the warn colour. */
  _packPending(pack) {
    return pack.online ? "a change was not taken: it will be sent again with the next one" : "changes saved, will be sent when it is back";
  }

  _buttonsCard(master) {
    const packs = master.packs || [];
    if (!packs.length) return "";
    // One block per X-Pack, its inputs under it: as many as it reports (4 on an X-Pack-RS).
    const blocks = packs.map((pack) => `<div class="pack ${pack.online ? "" : "offline"}" id="pack-${master.entry_id}-${esc(pack.uid)}">
      <div class="pack-head"><ha-icon icon="mdi:light-switch"></ha-icon>
        <div class="grow"><h4>${esc(this._packName(pack))}</h4>
          <div class="light-sub">${esc(this._packSub(pack))}${pack.pending ? ` · <span class="warn-text">${esc(this._packPending(pack))}</span>` : ""}</div></div>
        ${this._admin ? `<button class="icon-btn" data-action="pack-actions" data-entry="${master.entry_id}" data-uid="${esc(pack.uid)}" title="Rename, firmware or remove"><ha-icon icon="mdi:cog-outline"></ha-icon></button>` : ""}
        ${this._chip(pack.online, "Online", "Offline")}</div>
      ${pack.inputs.map((i) => {
        const toggle = i.mode === "toggle";
        const what = toggle
          ? `${this._actionText(master, i.action)} · off: ${this._actionText(master, i.action_off)}`
          : this._actionText(master, i.action);
        const edit = this._admin  // offline too: kept, and sent when it is back
          ? `<button class="btn secondary" data-action="edit-input" data-entry="${master.entry_id}" data-uid="${esc(pack.uid)}" data-input="${i.input}">Edit</button>`
          : "";
        return `<div class="scene-entry input-row"><ha-icon icon="${toggle ? "mdi:toggle-switch-outline" : "mdi:gesture-tap-button"}"></ha-icon>
          <div class="gr-name"><div class="light-name">${esc(i.name || `Input ${i.input}`)}</div>
            <div class="light-sub">Input ${i.input} · ${toggle ? "Switch" : "Push button"}</div></div>
          <div class="gr-pct">${esc(what)}</div>${edit}</div>`;
      }).join("")}</div>`).join("");
    return `<section class="card buttons-card">
      <div class="card-head"><ha-icon class="head-icon" icon="mdi:gesture-tap-button"></ha-icon>
        <div class="grow"><h2>Buttons</h2><div class="sub">What each X-Pack button or switch does. Kept on the X-Pack: it works without Home Assistant.</div></div></div>
      <div class="packs">${blocks}</div></section>`;
  }

  /** "Scene Evening", "Scene Evening · on / off", "Kitchen ceiling · on / off", "nothing". */
  _actionText(master, a) {
    if (!a || a.kind === "none") return "nothing";
    let text;
    const atLevel = a.brightness ? ` at ${Math.round((a.brightness / 255) * 100)} %` : "";
    if (a.kind.startsWith("scene")) {
      text = `Scene ${master.scenes.find((sc) => sc.id === a.scene_id)?.name || `${a.scene_id} (deleted)`}`;
      text += { scene: "", scene_toggle: " · on / off", scene_off: " · off" }[a.kind] ?? "";
    } else if (a.kind.startsWith("port")) {
      const light = master.lights.find((l) => l.id === a.light_id);
      const how = { port_on: "on", port_off: "off", port_toggle: "on / off" }[a.kind] + atLevel;
      text = `${light ? light.name || light.default_name : "A port (gone)"} · ${how}`;
    } else {
      const group = master.groups.find((g) => g.id === a.group_id)?.name || `${a.group_id} (deleted)`;
      const how = { group_on: "on", group_off: "off", group_toggle: "on / off" }[a.kind] + atLevel;
      text = `${group} · ${how}`;
    }
    return a.transition == null ? text : `${text} · ${+a.transition.toFixed(3)} s`;
  }

  _actionValue(a) {
    if (!a || a.kind === "none") return "none";
    if (a.kind.startsWith("port")) return `${a.kind}:${a.light_id}`;
    return a.kind.startsWith("scene") ? `${a.kind}:${a.scene_id}` : `${a.kind}:${a.group_id}`;
  }

  /** From a select's value; brightness and transition carry over. */
  _actionFromValue(value, was) {
    if (value === "none") return { kind: "none" };
    const [kind, id] = [value.slice(0, value.indexOf(":")), value.slice(value.indexOf(":") + 1)];
    const out = { kind, transition: was?.transition ?? null };
    if (kind.startsWith("scene")) out.scene_id = id;
    else if (kind.startsWith("port")) out.light_id = id;
    else out.group_id = id;
    if (ACTION_LEVEL_KINDS.includes(kind) && was?.brightness) out.brightness = was.brightness;
    return out;
  }

  _actionField(master, d, which, label) {
    const a = d[which];
    const value = this._actionValue(a);
    const lock = this._busy ? "disabled" : "";
    const opt = (v, text) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(text)}</option>`;
    // A scene: recalled at each press, or recalled and switched off in turn (kept on the X-Pack).
    const scenes = master.scenes.map((sc) => `${opt(`scene:${sc.id}`, `${sc.name}: on`)}${opt(`scene_toggle:${sc.id}`, `${sc.name}: on / off`)}`)
      .join("");
    const groups = master.groups.map((g) => `<optgroup label="${esc(g.name)}">
        ${opt(`group_toggle:${g.id}`, `${g.name}: on / off`)}${opt(`group_on:${g.id}`, `${g.name}: on`)}
        ${opt(`group_off:${g.id}`, `${g.name}: off`)}</optgroup>`).join("");
    // A port alone: on its XP-Mini, without Home Assistant, as a wall switch of that port.
    const ports = master.lights.map((l) => {
      const name = `${this._miniName(master, l.mini_uid)} · ${l.name || l.default_name}`;
      return `<optgroup label="${esc(name)}">
        ${opt(`port_toggle:${l.id}`, `${name}: on / off`)}${opt(`port_on:${l.id}`, `${name}: on`)}
        ${opt(`port_off:${l.id}`, `${name}: off`)}</optgroup>`;
    }).join("");
    // A light of an X-PoE switch: the XP-Master hears the press and tells the switch, in whole seconds
    // (none given: the port's default transition, which the XP-Master keeps for the switch).
    const onSwitch = (a.kind || "").startsWith("port")
      && isSwitch(this._mini(d.entry, master.lights.find((l) => l.id === a.light_id)?.mini_uid));
    const switchNote = onSwitch
      ? `<p class="sub">This light is on an X-PoE switch. The button works only while the XP-Master is running and can reach the switch.</p>`
      : "";
    const level = ACTION_LEVEL_KINDS.includes(a.kind)
      ? `<label class="field"><span>Level</span><span class="sub seconds"><input id="in-${which}-level" type="number" min="1" max="100"
          placeholder="—" value="${a.brightness ? Math.round((a.brightness / 255) * 100) : ""}" ${lock}>
          % (empty: only switches)</span></label>` : "";
    const transition = a.kind === "none" ? "" : `<label class="field"><span>Transition</span><span class="sub seconds">
        <input id="in-${which}-tr" type="number" min="0" max="${onSwitch ? "25" : "25.4"}" step="${onSwitch ? "1" : "0.1"}" placeholder="—"
          value="${a.transition == null ? "" : onSwitch ? Math.round(a.transition) : a.transition}" ${lock}>
        ${onSwitch ? "whole seconds (empty: the port's own)" :`seconds (empty: ${a.kind.startsWith("scene") ? "the scene's own" : "each port's own"})`}</span></label>`;
    return `<label class="field"><span>${label}</span>
        <select data-action="input-${which === "action" ? "action" : "action-off"}" ${lock}>
          ${opt("none", "Nothing")}
          ${scenes ? `<optgroup label="Scenes">${scenes}</optgroup>` : ""}${groups}${ports}
        </select></label>${switchNote}${level}${transition}`;
  }

  /** The action as set in the dialog; an error text if a value is out of range. */
  _readAction(d, which) {
    const a = { ...d[which] };
    if (a.kind === "none") return { kind: "none" };
    delete a.brightness;
    const lvl = this.shadowRoot.getElementById(`in-${which}-level`)?.value ?? "";
    if (lvl !== "") {
      const pct = Number(lvl);
      if (!(pct >= 1 && pct <= 100)) return "The level is 1 to 100 %";
      a.brightness = Math.max(1, Math.round((pct / 100) * 255));
    }
    const tr = this.shadowRoot.getElementById(`in-${which}-tr`)?.value ?? "";
    if (tr === "") a.transition = null;
    else if (!(Number(tr) >= 0 && Number(tr) <= 25.4)) return "A button's transition is 0 to 25.4 seconds";
    else a.transition = Number(tr);
    return a;
  }

  async _saveInput() {
    const d = this._dialog;
    const msg = { type: "netroni/pack_set_input", entry_id: d.entry, uid: d.uid, input: d.input, mode: d.mode,
      name: (this.shadowRoot.getElementById("input-name")?.value || "").trim() };
    for (const which of d.mode === "toggle" ? ["action", "action_off"] : ["action"]) {
      const a = this._readAction(d, which);
      if (typeof a === "string") {
        this._toast(a);
        return;
      }
      msg[which] = a;
    }
    await this._run(() => this._call(msg));
  }

  /** The strip's range as colours, as Home Assistant's own colour temperature slider shows them. */
  _cctGradient(warm, cool) {
    const stops = [0, 0.25, 0.5, 0.75, 1].map((at) => kelvinRgb(warm + (cool - warm) * at));
    return `linear-gradient(90deg, ${stops.join(", ")})`;
  }

  /** A scene's transitions as marks, as the apps show them: a ramp up and its seconds (start), a ramp
   * down and its seconds (end); none without. */
  _transitionMarks(start, end) {
    const mark = (label, path, ms) => {
      if (!ms) return [];
      const s = +(ms / 1000).toFixed(3);
      const tip = `${label} transition ${s} second${s === 1 ? "" : "s"}`;
      return [`<span class="ramp" title="${tip}" aria-label="${tip}" role="img"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg> ${s} s</span>`];
    };
    return [...mark("Start", RAMP_UP, start), ...mark("End", RAMP_DOWN, end)];
  }

  _sceneCard(master, scene) {
    const pct = (v) => `${Math.round((v / 255) * 100)} %`;
    const lights = scene.entries.filter((e) => e.light).length;
    const groups = scene.entries.length - lights;
    const parts = [lights ? `${lights} light${lights === 1 ? "" : "s"}` : "", groups ? `${groups} group${groups === 1 ? "" : "s"}` : ""]
      .filter(Boolean).join(", ") || "empty";
    const rows = scene.entries
      .map((e) => {
        const item = e.group ? master.groups.find((g) => g.id === e.group) : master.lights.find((l) => l.id === e.light);
        const name = e.group ? `${item?.name || e.group}` : item ? item.name || item.default_name : e.light;
        const sub = e.group ? "Group" : item ? `${this._miniName(master, item.mini_uid)} · ${item.key.replace("port", "").toUpperCase()}` : "";
        const what = e.on ? `On · <b>${pct(e.brightness ?? 255)}</b>${e.kelvin ? ` · ${e.kelvin} K` : ""}` : "Off";
        return `<div class="scene-entry"><ha-icon icon="${e.group ? "mdi:lightbulb-group-outline" : "mdi:lightbulb-outline"}"></ha-icon>
          <div class="gr-name"><div class="light-name">${esc(name)}</div><div class="light-sub">${esc(sub)}</div></div>
          <div class="gr-pct">${what}</div></div>`;
      })
      .join("");
    const edit = this._admin
      ? `<button class="btn secondary" data-action="edit-scene" data-entry="${master.entry_id}" data-scene="${esc(scene.id)}">Edit</button>`
      : "";
    // What triggers it: buttons for now (optional: a scene needs none).
    const triggers = (master.packs || []).flatMap((p) => p.inputs
      .filter((i) => [i.action, i.mode === "toggle" ? i.action_off : null].some((a) => a?.kind?.startsWith("scene") && a.scene_id === scene.id))
      .map((i) => i.name || `${this._packName(p)} input ${i.input}`));
    const tip = `Button${triggers.length > 1 ? "s" : ""}: ${triggers.join(", ")}`;
    const marks = [`Scene · ${parts}`, ...this._transitionMarks(scene.transition, scene.transition_end),
      ...(triggers.length ? [`<ha-icon class="chip-pack" icon="mdi:light-switch" title="${esc(tip)}" aria-label="${esc(tip)}"></ha-icon>`] : [])]
      .join(" · ");
    return `
      <section class="card scene-card ${this._gotoScene === `${master.entry_id}|${scene.id}` ? "target" : ""}" id="scene-${master.entry_id}-${esc(scene.id)}">
        <div class="card-head">
          <ha-icon class="head-icon" icon="mdi:palette-outline"></ha-icon>
          <div class="grow"><h3>${esc(scene.name)}</h3>
            <div class="sub">${marks}${this._profileTag(master.entry_id, "scenes", scene.id)}</div></div>
          <button class="btn" data-action="recall-scene" data-entity="${esc(scene.entity_id || "")}" ${scene.entity_id && master.connected ? "" : "disabled"}>Recall</button>
          ${edit}
        </div>
        ${rows ? `<div class="scene-entries">${rows}</div>` : `<div class="sub pad">Nothing in this scene. ${this._admin ? "Use Edit to add lights or groups." : ""}</div>`}
      </section>`;
  }

  /** A scene entry from how the light or group is now (its Home Assistant state). */
  _sceneEntryNow(master, key) {
    const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
    const item = kind === "group" ? master.groups.find((g) => g.id === id) : master.lights.find((l) => l.id === id);
    const st = item ? this._hass.states[item.entity_id] : null;
    const entry = { [kind]: id, on: st?.state === "on", brightness: Math.max(1, Number(st?.attributes.brightness) || 255) };
    if (kind === "light" && item?.kind === "tunable_white") {
      const mid = Math.round(((item.min_kelvin || 2200) + (item.max_kelvin || 5000)) / 2 / 50) * 50;
      entry.kelvin = Number(st?.attributes.color_temp_kelvin) || mid;
    }
    return entry;
  }

  _remoteCard(master) {
    const status = this._remote[master.entry_id];
    let body;
    if (!status) body = `<div class="empty small">Loading…</div>`;
    else if (status.error) body = this._banner("error", "mdi:alert-circle-outline", esc(status.error));
    else body = this._remoteBody(master, status);
    return `
      <section class="card">
        <div class="card-head">
          <ha-icon class="head-icon" icon="mdi:home-import-outline"></ha-icon>
          <div class="grow">
            <h2>Remote Access</h2>
            <div class="sub">${esc(master.name)} · Other Home Assistants and the Netroni app on your network can control this XP-Master.</div>
          </div>
        </div>
        ${body}
        ${this._xpMasters.includes(master) ? this._relaySection(master) : ""}
      </section>`;
  }

  _remoteBody(master, status) {
    const entry = master.entry_id;
    const when = (t) => (t ? new Date(t * 1000).toLocaleString() : "never");
    const renewing = status.key_rotation; // the keys are being renewed (docs/key-rotation.md in xp-master)
    const hasNew = (c) => renewing && (renewing.confirmed || []).includes(c.id);
    const keys = (c) => (renewing ? ` · ${hasNew(c) ? "has the new keys" : "doesn't have the new keys yet"}` : "");
    const clients = (status.clients || []).map(
      (c) => `<div class="app"><ha-icon icon="mdi:home-assistant"></ha-icon>
        <div class="grow"><div>${esc(c.name)}</div><div class="sub">Paired ${esc(when(c.created))} · last seen ${esc(when(c.last_seen))}${esc(keys(c))}</div></div>
        ${this._admin ? `<button class="btn secondary" data-action="remote-revoke" data-entry="${entry}" data-client="${esc(c.id)}" data-name="${esc(c.name)}" ${status.busy ? "disabled" : ""}>Remove</button>` : ""}</div>`
    );
    let html = `<h4>Paired Home Assistants and apps</h4>${clients.length ? `<div class="apps">${clients.join("")}</div>` : `<div class="sub pad">None yet.</div>`}`;
    // As on the XP-Master's display while pairing: name, serial, address.
    const shown = [master.name, master.master_id, status.address].filter(Boolean).map((p) => `<b>${esc(p)}</b>`).join(" · ");
    if (status.pairing && status.pairing.code) {
      const code = `${status.pairing.code.slice(0, 3)} ${status.pairing.code.slice(3)}`;
      html += `
        <div class="qr-box">
          <div class="grow">
            <h4>Pair a Home Assistant or app</h4>
            <p>In the other Home Assistant, add the <b>Netroni XP-Master</b> integration (it may already be offered under Discovered); in the Netroni app, tap the XP-Master. Then enter this code:</p>
            <p><b class="code">${esc(code)}</b></p>
            <div class="sub" id="remote-countdown-${entry}">The code works for 5 minutes.</div>
            <p class="sub">It is also on the XP-Master's display, with ${shown}. Check that the other Home Assistant or the app shows the same XP-Master.</p>
            <div class="actions"><button class="btn secondary" data-action="remote-cancel" data-entry="${entry}" ${status.busy ? "disabled" : ""}>Cancel</button></div>
          </div>
        </div>`;
    } else if (status.pairing) {
      html += `<div class="sub pad">A pairing window is open.</div>`;
    } else if (this._admin) {
      html += `<div class="actions"><button class="btn" data-action="remote-pair" data-entry="${entry}" ${status.busy ? "disabled" : ""}>
        ${status.busy ? "Opening…" : "Pair a Home Assistant or app"}</button></div>`;
    } else {
      html += `<div class="sub pad">An administrator can pair a Home Assistant or app.</div>`;
    }
    html += this._remoteKeys(status);
    html += `<p class="sub pad">The XP-Master only accepts remote connections while a Home Assistant or app is paired or a pairing window is open. The connection is encrypted; each has its own key and can be removed here.</p>`;
    return html;
  }

  // The XP-Master renews the keys that protect remote connections by itself before they run out; the
  // paired ones take them without pairing again. Shown only while that is under way.
  _remoteKeys(status) {
    const renewing = status.key_rotation;
    if (!renewing) return "";
    const clients = status.clients || [];
    const done = clients.filter((c) => (renewing.confirmed || []).includes(c.id)).length;
    const by = new Date(renewing.switch_after * 1000).toLocaleDateString();
    return `<h4>Keys</h4>
      <p class="sub pad">The XP-Master is renewing the keys that protect remote connections: ${done} of ${clients.length} have the new ones. It switches to them once all have, or on ${esc(by)} at the latest. One that doesn't have them by then has to be paired again; remove one that won't come back, and the switch doesn't wait for it.</p>`;
  }

  _matterCard(master) {
    const status = this._matter[master.entry_id];
    let body;
    if (!status) body = `<div class="empty small">Loading…</div>`;
    else if (status.error) body = this._banner("error", "mdi:alert-circle-outline", esc(status.error));
    else if (!status.connected && status.starting) body = this._banner("info", "mdi:timer-sand", "The Matter bridge of the XP-Master is starting. This takes about a minute.");
    else if (!status.connected) body = this._banner("warn", "mdi:power-plug-off-outline", "The Matter bridge of the XP-Master is not running.");
    else body = this._matterBody(master, status);
    return `
      <section class="card">
        <div class="card-head">
          <ha-icon class="head-icon" icon="mdi:access-point-network"></ha-icon>
          <div class="grow">
            <h2>Matter</h2>
            <div class="sub">${esc(master.name)} · SmartThings, Google Home, Alexa and Apple Home control the lights through Matter.</div>
          </div>
        </div>
        ${body}
      </section>`;
  }

  _matterBody(master, status) {
    const apps = (status.fabrics || []).map(
      (f) => `<div class="app"><ha-icon icon="${APP_ICONS[f.vendor] || "mdi:cellphone-link"}"></ha-icon>
        <div class="grow"><div>${esc(f.label || f.vendor)}</div><div class="sub">${esc(f.vendor)}</div></div></div>`
    );
    const paired = status.commissioned && apps.length;
    let html = `<h4>Paired apps</h4>${paired ? `<div class="apps">${apps.join("")}</div>` : `<div class="sub pad">Not paired with any app yet.</div>`}`;

    if (status.qr) {
      const until = `<div class="sub" id="countdown-${master.entry_id}">The code works for 3 minutes.</div>`;
      const cancel = this._admin
        ? `<div class="actions"><button class="btn secondary" data-action="cancel-pairing" data-entry="${master.entry_id}" ${status.closing ? "disabled" : ""}>${status.closing ? "Cancelling…" : "Cancel"}</button></div>`
        : "";
      html += `
        <div class="qr-box">
          <img class="qr" src="${status.qr}" alt="Matter pairing QR code">
          <div class="grow">
            <h4>${paired ? "Pair another app" : "Pair an app"}</h4>
            <p>In SmartThings, Google Home, Alexa or Apple Home, choose to add a Matter device and scan this code.</p>
            <p>Or enter the setup code <b class="code">${esc(status.code || status.manual_code)}</b></p>
            ${until}
            <p class="sub">Every XP-Mini light appears as its own device, named as in Home Assistant.</p>
            ${cancel}
          </div>
        </div>`;
    } else if (this._admin) {
      html += `<div class="actions"><button class="btn" data-action="pair-app" data-entry="${master.entry_id}" ${status.opening ? "disabled" : ""}>
        ${status.opening ? "Opening…" : paired ? "Pair another app" : "Pair an app"}</button></div>`;
    } else {
      html += `<div class="sub pad">An administrator can pair ${paired ? "another" : "an"} app.</div>`;
    }
    return html;
  }

  // --- dialogs ------------------------------------------------------------------------------

  _openDialog(dialog) {
    this._dialog = dialog;
    this._busy = false;
    this._renderDialog();
  }

  _cctLabels(warm, cool) {
    return `<span>${warm} K · A 100 %</span><span>${Math.round((warm + cool) / 2)} K · 50 / 50</span><span>${cool} K · B 100 %</span>`;
  }

  _closeDialog() {
    this._dialog = null;
    this._renderDialog();
  }

  _renderDialog() {
    const host = this.shadowRoot.getElementById("dialog");
    const d = this._dialog;
    if (!d) {
      host.innerHTML = "";
      return;
    }
    // Keep what was typed when the dialog re-renders (busy state).
    const typedName = this.shadowRoot.getElementById("light-name")?.value;
    const typedArea = this.shadowRoot.getElementById("light-area")?.value;
    const typedProfile = this._shownDialog === d ? this._chosenProfile() : null; // not a former dialog's
    this._shownDialog = d;
    let title = "";
    let body = "";
    let action = "";
    if (d.kind === "edit") {
      const master = this._master(d.entry);
      title = d.identified ? `${esc(d.light.default_name)} identified itself` : `Name ${esc(d.light.default_name)}`;
      const areas = Object.values(this._hass.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
      const current = typedArea ?? d.light.area_id ?? "";
      body = `
        <p class="sub">${esc(this._miniName(master, d.light.mini_uid))} · ${esc(d.light.default_name)}</p>
        <label class="field"><span>Name</span>
          <input id="light-name" type="text" value="${esc(typedName ?? d.light.name ?? "")}" placeholder="${esc(d.light.default_name)}" ${this._busy ? "disabled" : ""}></label>
        <label class="field"><span>Area</span>
          <select id="light-area" ${this._busy ? "disabled" : ""}>
            <option value="">No area</option>
            ${areas.map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === current ? "selected" : ""}>${esc(a.name)}</option>`).join("")}
          </select></label>
        ${this._profileChoice(d.entry, d.light.id, d.light.kind, typedProfile)}`;
      action = `<button class="btn" data-action="save-light" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "group") {
      const master = this._master(d.entry);
      const typed = this.shadowRoot.getElementById("group-name")?.value;
      title = d.groupId ? `Edit ${esc(d.name)}` : "New group";
      const byMini = master.minis
        .filter((mini) => can(mini, "group")) // an X-PoE switch's lights can't be in a group yet
        .map((mini) => {
          const items = master.lights
            .filter((l) => l.mini_uid === mini.uid)
            .map((l) => {
              // A light in another group can't be picked here: remove it from that group first.
              const other = l.group && l.group !== d.groupId ? master.groups.find((g) => g.id === l.group) : null;
              const checked = d.members.includes(l.id) ? "checked" : "";
              const locked = other || this._busy ? "disabled" : "";
              return `<label class="member ${other ? "taken" : ""}" ${other ? `title="In ${esc(other.name)}: remove it there first"` : ""}>
                <input type="checkbox" data-action="member" data-light="${esc(l.id)}" ${checked} ${locked}>
                <span>${esc(l.name || l.default_name)}</span><span class="sub">${esc(mini.name)} · ${l.key.replace("port", "").toUpperCase()}${other ? ` · in ${esc(other.name)}` : ""}</span></label>`;
            })
            .join("");
          return `<div class="member-mini">${esc(mini.name)}</div>${items}`;
        })
        .join("");
      body = `
        <label class="field"><span>Name</span>
          <input id="group-name" type="text" value="${esc(typed ?? d.name)}" placeholder="Kitchen ceiling" ${this._busy ? "disabled" : ""}></label>
        <div class="members-block"><div class="members-label">Lights</div><div class="members">${byMini}</div></div>
        <label class="field"><span>Area${d.areaTouched ? "" : " (the lights' area, if they share one)"}</span>
          <select id="group-area" ${this._busy ? "disabled" : ""}>
            <option value="">No area</option>
            ${Object.values(this._hass.areas || {}).sort((a, b) => a.name.localeCompare(b.name))
              .map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === d.areaId ? "selected" : ""}>${esc(a.name)}</option>`).join("")}
          </select></label>
        <label class="tw hide-row"><input type="checkbox" id="group-hide" ${d.hideMembers !== false ? "checked" : ""} ${this._busy ? "disabled" : ""}>
          <span class="switch"></span>Show only the group in Home Assistant and Matter apps</label>
        <p class="sub hide-note">Its lights are hidden on the Home Assistant dashboards (still usable in automations) and left out of SmartThings, Google Home and other Matter apps.</p>
        <p class="sub">A light is in one group at most: to move one here, remove it from its group first. The group's level scales the lights it switched on or set; each keeps its own brightness.</p>${master.minis.some((m) => !can(m, "group")) ? `
        <p class="sub">Lights of an X-PoE switch cannot be in a group yet and are not listed.</p>` : ""}`;
      action = `${d.groupId ? `<button class="btn ${d.confirmDelete ? "danger" : "secondary"}" data-action="delete-group" ${this._busy ? "disabled" : ""}>${d.confirmDelete ? "Delete for good" : "Delete group"}</button>` : ""}
        <button class="btn" data-action="save-group" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "scene") {
      const master = this._master(d.entry);
      title = d.sceneId ? `Edit ${esc(d.name || "scene")}` : "New scene";
      const lock = this._busy ? "disabled" : "";
      // A tunable white's colour temperature: a slider over its strip's range only (a value from before,
      // outside it, moves to the nearest end, as the light itself does).
      const kelvinSlider = (key, e, light) => {
        const [lo, hi] = light.min_kelvin && light.max_kelvin ? [light.min_kelvin, light.max_kelvin] : CCT_DEFAULT;
        if (e.kelvin != null) e.kelvin = Math.max(lo, Math.min(hi, e.kelvin));
        const k = e.kelvin ?? Math.round((lo + hi) / 2 / 50) * 50;
        return `<label class="scene-k"><input class="k-slider" type="range" min="${lo}" max="${hi}" step="50" value="${k}"
            style="background: ${this._cctGradient(lo, hi)}" aria-label="Colour temperature" data-action="scene-kelvin"
            data-key="${esc(key)}" ${lock}><span class="scene-kv" data-kv="${esc(key)}">${e.kelvin != null ? `${e.kelvin} K` : "– K"}</span></label>`;
      };
      const row = (key, name, sub, light) => {
        const e = d.entries[key];
        const set = e
          ? `<div class="scene-set">
              <label class="tw"><input type="checkbox" data-action="scene-on" data-key="${esc(key)}" ${e.on ? "checked" : ""} ${lock}><span class="switch"></span>On</label>
              <input class="slider" type="range" min="1" max="255" value="${e.brightness}" data-action="scene-brightness" data-key="${esc(key)}" ${lock}>
              <span class="scene-pct" data-pct="${esc(key)}">${Math.round((e.brightness / 255) * 100)} %</span>
              ${light?.kind === "tunable_white" ? kelvinSlider(key, e, light) : ""}
            </div>`
          : "";
        return `<div class="scene-row ${e ? "in" : ""}">
          <label class="member"><input type="checkbox" data-action="scene-member" data-key="${esc(key)}" ${e ? "checked" : ""} ${lock}>
            <span>${esc(name)}</span><span class="sub">${esc(sub)}</span></label>${set}</div>`;
      };
      const groups = (master.groups || []).map((g) => row(`group:${g.id}`, g.name, `Group · ${g.members.length} light${g.members.length === 1 ? "" : "s"}`)).join("");
      const lights = master.minis
        .filter((mini) => can(mini, "scene")) // an X-PoE switch's lights can't be in a scene yet
        .map((mini) => {
          const items = master.lights.filter((l) => l.mini_uid === mini.uid)
            .map((l) => row(`light:${l.id}`, l.name || l.default_name, `${mini.name} · ${l.key.replace("port", "").toUpperCase()}`, l)).join("");
          return items ? `<div class="member-mini">${esc(mini.name)}</div>${items}` : "";
        })
        .join("");
      body = `
        <label class="field"><span>Name</span>
          <input id="scene-name" type="text" value="${esc(d.name)}" placeholder="Evening" ${lock}></label>
        <label class="field"><span>Start transition</span><span class="sub seconds">
          <input id="scene-start" type="number" min="0" max="600" step="0.1" placeholder="—" value="${esc(String(d.transition))}" ${lock}>
          seconds, coming on when recalled (empty: none)</span></label>
        <label class="field"><span>End transition</span><span class="sub seconds">
          <input id="scene-end" type="number" min="0" max="600" step="0.1" placeholder="—" value="${esc(String(d.transitionEnd))}" ${lock}>
          seconds, going off (empty: none)</span></label>
        <div class="members-block"><div class="members-label">What it sets</div><div class="members scene-members">
          ${groups ? `<div class="member-mini">Groups</div>${groups}` : ""}${lights}</div></div>
        <div class="actions left"><button class="btn secondary" data-action="scene-now" ${Object.keys(d.entries).length && !this._busy ? "" : "disabled"}>Set from the lights as they are now</button></div>
        <p class="sub">Each XP-Mini keeps its part and all of them change at once when the scene is recalled, also without Home Assistant. A light's own setting wins over its group's. A group's brightness is its level: its lights keep their own brightness under it. A light with its own setting gives out exactly that.</p>${master.minis.some((m) => !can(m, "scene")) ? `
        <p class="sub">Lights of an X-PoE switch cannot be in a scene yet and are not listed.</p>` : ""}`;
      action = `${d.sceneId ? `<button class="btn ${d.confirmDelete ? "danger" : "secondary"}" data-action="delete-scene" ${lock}>${d.confirmDelete ? "Delete for good" : "Delete scene"}</button>` : ""}
        <button class="btn" data-action="save-scene" ${lock}>Save</button>`;
    } else if (d.kind === "input") {
      const master = this._master(d.entry);
      const pack = (master?.packs || []).find((p) => p.uid === d.uid) || { uid: d.uid };
      const lock = this._busy ? "disabled" : "";
      const toggle = d.mode === "toggle";
      title = `Input ${d.input} of ${esc(this._packName(pack))}`;
      body = `
        <label class="field"><span>Name</span>
          <input id="input-name" type="text" maxlength="32" value="${esc(d.name)}" placeholder="Input ${d.input}" ${lock}></label>
        <div class="field"><span>Connected</span>
          <label class="choice"><input type="radio" name="input-mode" value="push" ${toggle ? "" : "checked"} ${lock}>
            <span><b>Push button</b><span class="sub">Each press does it.</span></span></label>
          <label class="choice"><input type="radio" name="input-mode" value="toggle" ${toggle ? "checked" : ""} ${lock}>
            <span><b>Switch</b><span class="sub">Turned on does one thing, turned off another.</span></span></label>
        </div>
        ${this._actionField(master, d, "action", toggle ? "When turned on" : "When pressed")}
        ${toggle ? this._actionField(master, d, "action_off", "When turned off") : ""}
        <p class="sub">Kept on the X-Pack: the button works the same without the XP-Master or Home Assistant. "On / off" switches the group the other way at each press.</p>`;
      action = `<button class="btn" data-action="save-input" ${lock}>Save</button>`;
    } else if (d.kind === "cct") {
      const mini = this._mini(d.entry, d.uid);
      const light = this._master(d.entry)?.lights.find((l) => l.mini_uid === d.uid && l.key === `port${d.port}t`);
      const preset = CCT_PRESETS.findIndex((p) => p.range[0] === d.warm && p.range[1] === d.cool);
      const selected = d.custom ? -1 : preset;
      const locked = selected >= 0 || this._busy ? "disabled" : "";
      title = `Colour range of Port ${d.port}T`;
      body = `
        <p class="sub">${esc(mini?.name)} · ${esc(light?.name || light?.default_name || `Port ${d.port}T`)} · the strip's warmest and coolest white</p>
        <label class="field"><span>Strip</span>
          <select id="cct-preset" ${this._busy ? "disabled" : ""}>
            ${CCT_PRESETS.map((p, i) => `<option value="${i}" ${i === selected ? "selected" : ""}>${p.label} · ${cctLabel(p.range)}</option>`).join("")}
            <option value="custom" ${selected < 0 ? "selected" : ""}>Custom</option>
          </select></label>
        <div class="field-row">
          <label class="field"><span>Warm (A at 100 %), K</span>
            <input id="cct-warm" type="number" min="1000" max="10000" step="50" value="${d.warm}" ${locked}></label>
          <label class="field"><span>Cool (B at 100 %), K</span>
            <input id="cct-cool" type="number" min="1000" max="10000" step="50" value="${d.cool}" ${locked}></label>
        </div>
        <div class="cct-bar" id="cct-bar" style="background: ${this._cctGradient(d.warm, d.cool)}"></div>
        <div class="cct-labels" id="cct-labels">${this._cctLabels(d.warm, d.cool)}</div>
        <p class="sub">Home Assistant, Matter and the ${isSwitch(mini) ? "X-PoE switch" : "XP-Mini"} use this range for this light. A colour temperature outside the new range moves to its nearest end.</p>`;
      body += this._profileChoice(d.entry, d.light, "tunable_white", typedProfile);
      action = `<button class="btn" data-action="save-cct" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "pairs") {
      const mini = this._mini(d.entry, d.uid);
      title = d.make ? `Make Port ${d.port} tunable white?` : `Split Port ${d.port}T?`;
      body = d.make
        ? `<p>Port ${d.port}A and Port ${d.port}B of ${esc(mini?.name)} become one light, <b>Port ${d.port}T</b>, with brightness and colour temperature: A is warm white, B cool white.</p>`
        : `<p><b>Port ${d.port}T</b> of ${esc(mini?.name)} becomes two dimmable lights again, Port ${d.port}A and Port ${d.port}B.</p>`;
      body += `<p class="sub">The lights that are replaced lose their names and areas; automations, scenes and dashboards that use them must be updated.</p>`;
      action = `<button class="btn" data-action="confirm-pairs" ${this._busy ? "disabled" : ""}>${d.make ? "Make tunable white" : "Split"}</button>`;
    } else if (d.kind === "remove") {
      const mini = this._mini(d.entry, d.uid);
      title = `Remove ${esc(mini?.name || d.uid)}?`;
      body = `<p>${esc(mini?.name || d.uid)} (${esc(d.uid)}) is removed from the XP-Master: its lights, names and DMX block are deleted.</p>
        <p class="sub">If it is connected again later, it will be added as a new XP-Mini.</p>`;
      action = `<button class="btn danger" data-action="confirm-remove" ${this._busy ? "disabled" : ""}>Remove XP-Mini</button>`;
      if (isSwitch(mini)) {
        // A switch is removed as it is, online too: nothing to disconnect first.
        body = `<p>${esc(mini.name)} will be removed from the XP-Master, together with its lights and their names. Nothing changes on the switch itself: its lights stay as they are.</p>
          <p class="sub">The switch will not be added again automatically. It can be added again later in this panel.</p>`;
        action = `<button class="btn danger" data-action="confirm-remove" ${this._busy ? "disabled" : ""}>Remove X-PoE switch</button>`;
      }
      if (isKnx(mini)) {
        body = `<p>${esc(mini.name)} will be removed from the XP-Master, together with its lights and their names. Nothing is sent to the actuator: its channels stay as they are.</p>
          <p class="sub">X-Pack buttons set to one of its channels no longer switch it.</p>`;
        action = `<button class="btn danger" data-action="confirm-remove" ${this._busy ? "disabled" : ""}>Remove KNX actuator</button>`;
      }
    } else if (d.kind === "pack-actions") {
      const pack = this._pack(d.entry, d.uid);
      const name = pack ? this._packName(pack) : d.uid;
      const data = `data-entry="${d.entry}" data-uid="${esc(d.uid)}"`;
      const update = this._packUpdate(pack);
      const item = (action, icon, label, text, enabled, danger = false) => `
        <button class="menu-item ${danger ? "danger-text" : ""}" data-action="${action}" ${data} ${enabled ? "" : "disabled"}>
          <ha-icon icon="${icon}"></ha-icon><span><b>${label}</b><span class="sub">${text}</span></span></button>`;
      title = esc(name);
      body = `<div class="menu">
        ${item("pack-rename", "mdi:pencil-outline", "Rename…", pack?.online ? "Kept on the X-Pack." : "Saved, and will be sent when it is back.", !!pack)}
        ${item("pack-firmware", "mdi:update", "Firmware",
          !pack?.online ? "Only when it is online." : update ? `${esc(pack.firmware || "?")} → ${esc(update)} is available: update it.` : `${esc(pack.firmware || "?")}: up to date.`,
          !!(pack?.online && pack.firmware_entity))}
        ${item("goto-pack", "mdi:gesture-tap-button", "Its buttons", "What each of its inputs does, on the Scenes tab.", !!pack)}
        ${item("pack-remove", "mdi:delete-outline", "Remove…", pack?.online ? "Only when it is offline (disconnected for good)." : "Forget it and its buttons' set-up.", !!pack && !pack.online, true)}
      </div>`;
    } else if (d.kind === "pack-rename") {
      const pack = this._pack(d.entry, d.uid);
      title = `Rename ${esc(pack ? this._packName(pack) : d.uid)}`;
      body = `<label class="field"><span>Name</span><input id="pack-name" maxlength="32" value="${esc(d.name)}"></label>
        <p class="sub">${pack?.online ? "Kept on the X-Pack." : "It is offline: the name is saved, and will be sent when it is back."}</p>`;
      action = `<button class="btn" data-action="save-pack-name" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "pack-remove") {
      const pack = this._pack(d.entry, d.uid);
      const name = pack ? this._packName(pack) : d.uid;
      title = `Remove ${esc(name)}?`;
      body = `<p>${esc(name)} (${esc(d.uid)}) is removed from the XP-Master, with its buttons' set-up and its device in Home Assistant.</p>
        <p class="sub">If it is connected again later, it will be added as a new X-Pack with the buttons it has kept.</p>`;
      action = `<button class="btn danger" data-action="confirm-pack-remove" ${this._busy ? "disabled" : ""}>Remove X-Pack</button>`;
    } else if (d.kind === "mini-actions") {
      const master = this._master(d.entry);
      const mini = this._mini(d.entry, d.uid);
      const data = `data-entry="${d.entry}" data-uid="${esc(d.uid)}"`;
      const spares = (master?.minis || []).some((m) => m.online && m.uid !== d.uid && isXpMini(m));
      const item = (action, icon, label, text, enabled, danger = false) => `
        <button class="menu-item ${danger ? "danger-text" : ""}" data-action="${action}" ${data} ${enabled ? "" : "disabled"}>
          <ha-icon icon="${icon}"></ha-icon><span><b>${label}</b><span class="sub">${text}</span></span></button>`;
      title = esc(mini?.name || d.uid);
      // An XP-Mini does all of these; an X-PoE switch only what its features name (so: remove).
      body = `<div class="menu">
        ${can(mini, "restart") ? item("restart", "mdi:restart", "Restart", "Keeps all its settings; back within a few seconds.", mini?.online) : ""}
        ${can(mini, "dmx") ? item("dmx", "mdi:tune-vertical", "DMX…", mini?.online ? `Channels ${dmxRange(mini.dmx_start, mini.dmx_resolution || 8)} at ${mini.dmx_resolution || 8}-bit; change them, or 8 or 16-bit, for a DMX console.` : "Only when it is online.", mini?.online) : ""}
        ${can(mini, "curve") && Object.keys(mini?.settings_offered?.dimming_curves || {}).length
          ? item("curve", "mdi:chart-bell-curve-cumulative", "Dimming curve…",
            mini?.online ? `${esc(mini.settings_offered.dimming_curves[String(mini.dimming_curve)] || "")}: how the brightness follows the level, for all its ports.` : "Only when it is online.", mini?.online)
          : ""}
        ${can(mini, "factory_reset") ? item("reset", "mdi:backup-restore", "Factory reset…", "Forgets everything; found again as a new XP-Mini.", mini?.online, true) : ""}
        ${can(mini, "replace") ? item("replace", "mdi:swap-horizontal", "Replace…", mini?.online ? "Only when it is offline: a new XP-Mini takes its place." : "A new XP-Mini takes its place.", !mini?.online && spares) : ""}
        ${isSwitch(mini)
          ? (mini.xpoe.problem === "certificate" ? item("xpoe-trust", "mdi:shield-check-outline", "Trust its new certificate…", "Its security certificate has changed. If the switch was replaced or reset, the new certificate can be trusted.", true) : "")
            + (mini.xpoe.problem === "login" ? item("xpoe-login", "mdi:key-outline", "Enter its new login…", "Its login was changed. It cannot be reached until the new login is entered.", true) : "")
            + item("remove", "mdi:delete-outline", "Remove…", "Removes the switch and its lights. It does not need to be disconnected first.", true, true)
          : item("remove", "mdi:delete-outline", "Remove…", mini?.online ? "Only when it is offline (disconnected for good)." : "Forget it: lights, names and DMX block.", !mini?.online, true)}
      </div>`;
      if (isSwitch(mini)) body = `<div class="facts">${this._switchFacts(mini)}</div>${body}`;
    } else if (d.kind === "curve") {
      const mini = this._mini(d.entry, d.uid);
      const curves = mini?.settings_offered?.dimming_curves || {};
      title = `Dimming curve of ${esc(mini?.name || d.uid)}`;
      body = `<div class="field">${Object.entries(curves)
        .map(([id, label]) => `
          <label class="choice"><input type="radio" name="curve" value="${esc(id)}" ${Number(id) === d.curve ? "checked" : ""}>
            <span><b>${esc(label)}</b>${Number(id) === 6 ? `<span class="sub">The default: even steps for the eye.</span>` : ""}</span></label>`)
        .join("")}</div>
        <p class="sub">How the light's brightness follows the level, for all ports of this XP-Mini. Used at once.</p>`;
      action = `<button class="btn" data-action="save-curve" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "universe") {
      const [low, high] = UNIVERSES[d.protocol];
      const name = d.protocol === "sacn" ? "sACN" : "Art-Net";
      title = `${name} universe`;
      body = `<label class="field"><span>Universe (${low}–${high})</span>
          <input id="universe-value" type="number" min="${low}" max="${high}" step="1" value="${esc(d.value)}"></label>
        <p class="sub">The universe this XP-Master ${d.protocol === "sacn" ? "listens to" : "responds as"}: the one set in the console's ${name} output. In use at once.</p>`;
      action = `<button class="btn" data-action="save-universe" ${this._busy ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "dmx") {
      const mini = this._mini(d.entry, d.uid);
      const name = esc(mini?.name || d.uid);
      const now = mini?.dmx_resolution || 8;
      // The resolutions it takes, by its description; all while that isn't known (older XP-Master).
      const takes = mini?.settings_offered?.dmx_resolutions;
      const option = (resolution, text) => {
        const off = takes && !takes.includes(resolution);
        return `
        <label class="choice"><input type="radio" name="dmx-res" value="${resolution}" ${d.resolution === resolution ? "checked" : ""} ${off ? "disabled" : ""}>
          <span><b>${resolution}-bit</b><span class="sub">${off ? "Needs newer XP-Mini firmware" : text}</span></span></label>`;
      };
      const check = this._dmxCheck();
      title = `DMX of ${name}`;
      body = `<p>${name} listens to DMX channels ${mini ? dmxRange(mini.dmx_start, now) : "?"} at ${now}-bit.</p>
        <div class="field"><span>Resolution</span>
          ${option(8, "16 channels, one per output: Port 1A, 1B, 2A …")}
          ${option(16, "32 channels, two per output (coarse, fine), for a 16-bit console")}</div>
        <label class="field"><span>Start channel</span>
          <input id="dmx-start" type="number" inputmode="numeric" min="1" max="${513 - dmxSize(d.resolution)}" value="${d.start ?? ""}"></label>
        <div id="dmx-check" class="sub dmx-check ${check.ok ? "" : "bad-text"}">${d.full ? "No room for a block this size: DMX is full." : check.text}</div>
        <p class="sub">A DMX console patched to the old channels no longer controls it. Its lights, names and groups stay as they are.</p>`;
      action = `<button class="btn" id="dmx-save" data-action="confirm-dmx" ${this._busy || !check.ok || !check.changed ? "disabled" : ""}>Save</button>`;
    } else if (d.kind === "reset") {
      const mini = this._mini(d.entry, d.uid);
      const name = esc(mini?.name || d.uid);
      title = `Reset ${name} to factory settings?`;
      body = `<p>${name} (${esc(d.uid)}) forgets all its settings and its lights go off. The XP-Master forgets it too: it is found again as a new XP-Mini, with default light names, no areas and the first free DMX block.</p>
        <p class="sub">Automations, scenes and dashboards that use its lights may have to be updated. To restart it without losing anything, use Restart instead.</p>`;
      action = `<button class="btn danger" data-action="confirm-reset" ${this._busy ? "disabled" : ""}>Factory reset</button>`;
    } else if (d.kind === "replace") {
      const master = this._master(d.entry);
      const mini = this._mini(d.entry, d.uid);
      const name = esc(mini?.name || d.uid);
      const spares = (master?.minis || []).filter((m) => m.online && m.uid !== d.uid && isXpMini(m)).sort((a, b) => b.replace_candidate - a.replace_candidate);
      title = `Replace ${name}`;
      body = `<p>The new XP-Mini takes the place of ${name}: its DMX block ${mini?.dmx_start}, port settings, light names, areas and groups. The lights keep their entities, so automations, scenes, dashboards and Matter apps keep working.</p>
        <label class="field"><span>New XP-Mini</span>
          <select id="replace-new">${spares
            .map((m) => `<option value="${esc(m.uid)}">${esc(m.name)} (${esc(m.hardware_uid || m.uid)})${m.replace_candidate ? " · new" : ""}</option>`)
            .join("")}</select></label>
        <p class="sub">The new XP-Mini's own entry is removed, with any names given to its lights.</p>`;
      action = `<button class="btn" data-action="confirm-replace" ${this._busy ? "disabled" : ""}>Replace</button>`;
    } else if (d.kind === "xpoe-add") {
      const lock = this._busy ? "disabled" : "";
      if (d.mac) {
        // One we found that refuses the default login.
        title = `Log in to ${esc(d.host)}`;
        body = `<p>This switch requires a login. Enter it to add the switch.</p>
          ${this._xpoeLoginFields(d)}
          <p class="sub">The login is stored on the XP-Master so it can reach the switch. It is not stored in Home Assistant.</p>`;
      } else {
        title = "Add an X-PoE switch";
        body = `<p>Enter the switch's IP address or network name to add it.</p>
          <label class="field"><span>IP address or name</span>
            <input id="xpoe-address" type="text" maxlength="253" autocomplete="off" autocapitalize="none" spellcheck="false"
              placeholder="192.168.1.50" value="${esc(d.address || "")}" ${lock}></label>
          ${this._xpoeLoginFields(d)}
          <p class="sub">If the switch's login was never changed, leave the username and password empty. A login entered here is stored on the XP-Master, not in Home Assistant.</p>`;
      }
      action = `<button class="btn" data-action="confirm-xpoe-add" ${lock}>${this._busy ? "Adding…" : "Add switch"}</button>`;
    } else if (d.kind === "xpoe-login") {
      const name = esc(this._mini(d.entry, d.uid)?.name || d.uid);
      title = `Log in to ${name} again`;
      body = `<p>The login of ${name} was changed on the switch, so it cannot be reached. Enter the new login to reconnect it.</p>
        ${this._xpoeLoginFields(d)}
        <p class="sub">If the switch is back on its default login, leave both fields empty. A login entered here is stored on the XP-Master, not in Home Assistant.</p>`;
      action = `<button class="btn" data-action="confirm-xpoe-login" ${this._busy ? "disabled" : ""}>${this._busy ? "Connecting…" : "Connect"}</button>`;
    } else if (d.kind === "xpoe-ports") {
      title = `Port settings of ${esc(this._mini(d.entry, d.uid)?.name || d.uid)}`;
      body = this._xpoePortsBody(d);
      if (d.ports?.web_url) action = `<button class="btn" data-action="xpoe-open-page">Open the switch's settings page</button>`;
    } else if (d.kind === "xpoe-trust") {
      const name = esc(this._mini(d.entry, d.uid)?.name || d.uid);
      title = `Trust the new certificate of ${name}?`;
      body = `<p>The switch's security certificate has changed. If the switch was replaced, reset or has just updated itself, trust the new certificate to restore control of its lights.</p>
        <p class="sub">If the reason for the change is unknown, check the network before continuing.</p>`;
      action = `<button class="btn" data-action="confirm-xpoe-trust" ${this._busy ? "disabled" : ""}>Trust the new certificate</button>`;
    }
    // Redrawn on every tick or slider change: the dialog and its list stay where they were scrolled.
    const scrolled = [".dialog", ".members"].map((sel) => [sel, host.querySelector(sel)?.scrollTop]);
    host.innerHTML = `
      <div class="scrim" data-action="scrim">
        <div class="dialog ${d.kind === "xpoe-ports" ? "wide" : ""}" role="dialog" aria-modal="true">
          <div class="dialog-head"><h2>${title}</h2>
            <button class="icon-btn" data-action="close-dialog" title="Close"><ha-icon icon="mdi:close"></ha-icon></button></div>
          ${body}
          <div class="dialog-actions">
            <button class="btn secondary" data-action="close-dialog">${action ? "Cancel" : "Close"}</button>${action}
          </div>
        </div>
      </div>`;
    for (const [sel, top] of scrolled) {
      const el = host.querySelector(sel);
      if (el && top) el.scrollTop = top;
    }
  }
}

const STYLE = `
  :host {
    display: block; height: 100%; background: var(--primary-background-color); color: var(--primary-text-color);
    font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif);
    --ok: var(--success-color, #43a047); --bad: var(--error-color, #db4437); --warn: var(--warning-color, #ffa600);
    --card: var(--ha-card-background, var(--card-background-color, #fff)); --line: var(--divider-color, rgba(0,0,0,.12));
    --lamp-on: var(--state-light-active-color, #ff9800);
    --mdc-icon-size: 20px;
  }
  * { box-sizing: border-box; }
  #main { display: flex; flex-direction: column; height: 100%; }
  .toolbar { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 16px; flex: none;
    background: var(--app-header-background-color, var(--card)); color: var(--app-header-text-color, var(--primary-text-color));
    border-bottom: 1px solid var(--line); }
  .toolbar .title { font-size: 20px; font-weight: 400; }
  .logo { --mdc-icon-size: 24px; }
  .tabs { display: flex; gap: 4px; padding: 0 16px; flex: none; background: var(--card); border-bottom: 1px solid var(--line); overflow-x: auto; }
  .tab { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--secondary-text-color);
    font: inherit; font-weight: 500; padding: 14px 12px 12px; cursor: pointer; white-space: nowrap; }
  .tab.active { color: var(--primary-color); border-bottom-color: var(--primary-color); }
  .content { flex: 1; overflow-y: auto; }
  .inner { max-width: 1240px; margin: 0 auto; padding: 16px; }
  .empty { padding: 48px 16px; text-align: center; color: var(--secondary-text-color); }
  .empty.small { padding: 16px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: var(--ha-card-border-radius, 12px);
    padding: 16px; margin-bottom: 16px; box-shadow: var(--ha-card-box-shadow, none); }
  .card.offline { border-color: var(--warn); }
  .card-head { display: flex; align-items: center; gap: 12px; }
  .head-icon { --mdc-icon-size: 28px; color: var(--primary-color); flex: none; }
  .head-icon.mini-icon { --mdc-icon-size: 40px; margin: -6px -4px; } /* tall drawing: larger box */
  /* An X-PoE switch: assets/x-poe.svg whole, tile and drawing (XPOE_SVG) */
  .xpoe-icon { flex: none; width: 36px; height: 36px; margin: -4px 0; display: block; }
  .grow { flex: 1; min-width: 0; }
  h2, h3, h4 { margin: 0; font-weight: 500; }
  h2 { font-size: 20px; } h3 { font-size: 17px; } h4 { font-size: 14px; margin: 16px 0 8px; }
  .sub { color: var(--secondary-text-color); font-size: 13px; }
  .sub.pad { padding: 4px 0 8px; }
  p { margin: 8px 0; line-height: 1.45; }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 12px;
    font-weight: 500; white-space: nowrap; border: 1px solid currentColor; }
  .chip .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .chip.ok { color: var(--ok); } .chip.bad { color: var(--bad); }
  .warn-text { color: var(--warn); }
  .facts { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 14px 0 2px; }
  .set-row { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-top: 1px solid var(--line); }
  .set-row:first-of-type { border-top: 0; }
  .set-value { font-size: 15px; font-weight: 500; }
  .mqtt-form, .control-form, .knx-form, .circadian-form { margin-top: 4px; }
  .knx-form .field-row, .knx-grid { flex-wrap: wrap; }
  .knx-form .field { min-width: 200px; }
  .knx-found { border: 1px solid var(--line); border-radius: 10px; padding: 0 12px; margin-top: 10px; }
  .knx-table { margin-top: 18px; border-top: 1px solid var(--line); padding-top: 6px; container: knx / inline-size; }
  .knx-head { padding: 8px 0; align-items: center; }
  .knx-meter { flex: none; width: 72px; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .knx-meter span { display: block; height: 100%; border-radius: 3px; background: var(--primary-color); transition: width .3s; }
  .knx-intro { margin: 2px 0 16px; font-size: 13.5px; line-height: 1.45; color: var(--secondary-text-color); }
  .knx-layout { display: grid; grid-template-columns: minmax(210px, 250px) 1fr; gap: 8px 28px; padding: 18px 20px;
    border-radius: 16px; margin-bottom: 8px;
    background: color-mix(in srgb, var(--primary-color) 5%, var(--card));
    border: 1px solid color-mix(in srgb, var(--primary-color) 22%, var(--line)); }
  .knx-layout-title { font-size: 16px; font-weight: 600; letter-spacing: -.01em; }
  .knx-layout-side p { margin: 6px 0 16px; font-size: 13px; line-height: 1.45; color: var(--secondary-text-color); }
  .knx-layout-side p b { color: var(--primary-text-color); font-family: var(--code-font-family, ui-monospace, monospace); }
  .knx-main-field { display: block; }
  .knx-main-field > label { display: block; font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
    color: var(--secondary-text-color); margin-bottom: 6px; }
  .knx-main-box { display: inline-flex; align-items: stretch; background: var(--card); border: 1px solid var(--line);
    border-radius: 12px; overflow: hidden; transition: border-color .15s, box-shadow .15s; }
  .knx-main-box:focus-within { border-color: var(--primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color) 22%, transparent); }
  .knx-main-box input { border: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
  .knx-steps { display: flex; flex-direction: column; border-left: 1px solid var(--line); }
  .knx-steps button { flex: 1; width: 30px; display: grid; place-items: center; padding: 0; border: 0; cursor: pointer;
    background: none; color: var(--secondary-text-color); transition: background .12s, color .12s; }
  .knx-steps button + button { border-top: 1px solid var(--line); }
  .knx-steps button:hover:not(:disabled) { background: color-mix(in srgb, var(--primary-color) 10%, transparent); color: var(--primary-color); }
  .knx-steps button:active:not(:disabled) { background: color-mix(in srgb, var(--primary-color) 20%, transparent); }
  .knx-steps button:disabled { opacity: .3; cursor: default; }
  .knx-steps svg { width: 10px; height: 6px; fill: currentColor; }
  .knx-main-field input { width: 76px; box-sizing: border-box; padding: 6px 4px; text-align: center;
    font: 600 30px/1.2 var(--code-font-family, ui-monospace, monospace); font-variant-numeric: tabular-nums;
    color: var(--primary-text-color); background: var(--card); border: 1px solid var(--line); border-radius: 12px;
    -moz-appearance: textfield; transition: border-color .15s, box-shadow .15s; }
  .knx-main-field input::-webkit-inner-spin-button, .knx-seg.edit::-webkit-inner-spin-button,
  .knx-main-field input::-webkit-outer-spin-button, .knx-seg.edit::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
  .knx-main-field input:focus { outline: none; border-color: var(--primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color) 22%, transparent); }
  .knx-check { display: flex; align-items: flex-start; gap: 8px; margin: 16px 0 14px; font-size: 13px; cursor: pointer; }
  .knx-check input { margin: 1px 0 0; accent-color: var(--primary-color); width: 16px; height: 16px; flex: none; }
  .knx-layout-actions { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; }
  .knx-layout-actions .knx-clear { color: var(--bad); }
  .knx-layout-rows { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .knx-layout-row { display: grid; grid-template-columns: 20px 1fr auto; align-items: center; gap: 12px;
    padding: 6px 8px; border-radius: 10px; transition: background .15s; }
  .knx-layout-row:hover, .knx-layout-row:focus-within { background: color-mix(in srgb, var(--primary-color) 8%, transparent); }
  .knx-layout-row > ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); }
  .knx-layout-name { font-size: 14px; line-height: 1.25; }
  .knx-layout-name small { display: block; font-size: 11.5px; color: var(--secondary-text-color); }
  .knx-addr { display: inline-flex; align-items: center; gap: 1px; padding: 3px; border-radius: 10px;
    background: var(--card); border: 1px solid var(--line);
    font: 500 14px/1 var(--code-font-family, ui-monospace, monospace); font-variant-numeric: tabular-nums; }
  .knx-addr i, .knx-layout-foot i { font-style: normal; color: var(--secondary-text-color); opacity: .55; padding: 0 1px; }
  .knx-seg { display: inline-block; min-width: 26px; box-sizing: border-box; padding: 5px 4px; border-radius: 7px; text-align: center; }
  .knx-seg.locked { color: var(--secondary-text-color); background: color-mix(in srgb, var(--secondary-text-color) 12%, transparent); }
  .knx-seg.n { color: var(--secondary-text-color); font-style: italic; }
  .knx-seg.edit { width: 36px; font: inherit; font-weight: 700; color: var(--primary-color); -moz-appearance: textfield;
    background: color-mix(in srgb, var(--primary-color) 12%, transparent); border: 1px solid transparent; outline: none;
    transition: border-color .15s, background .15s; }
  .knx-seg.edit:hover { border-color: color-mix(in srgb, var(--primary-color) 40%, transparent); }
  .knx-seg.edit:focus { background: var(--card); border-color: var(--primary-color); }
  .knx-seg.edit.bad { color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, transparent); border-color: var(--bad); }
  .knx-layout-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 1px; margin: 8px 8px 0; padding-top: 10px;
    border-top: 1px dashed var(--line); font-size: 12.5px; color: var(--secondary-text-color); }
  .knx-layout-foot .knx-seg { font: 500 12.5px/1 var(--code-font-family, ui-monospace, monospace); min-width: 20px; padding: 4px 3px; }
  .knx-layout-foot > span:nth-of-type(3) { margin-right: 8px; }
  .knx-group-title { display: flex; align-items: center; gap: 8px; margin: 22px 2px 8px; font-size: 11.5px; font-weight: 600;
    letter-spacing: .07em; text-transform: uppercase; color: var(--secondary-text-color); }
  .knx-group-title ha-icon { --mdc-icon-size: 16px; }
  .knx-group-title .svg-icon { width: 16px; height: 16px; }
  .knx-group-title span { padding: 1px 7px; border-radius: 10px; background: var(--line); font-size: 11px; letter-spacing: 0; }
  .knx-group-title .knx-all { margin-left: auto; display: flex; gap: 2px; text-transform: none; letter-spacing: 0; }
  .knx-group-title .knx-all .btn { padding: 4px 10px; }
  .knx-list { border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--card); }
  .knx-item + .knx-item { border-top: 1px solid var(--line); }
  .knx-item.editing { background: color-mix(in srgb, var(--primary-color) 4%, var(--card)); }
  .knx-item-row { display: grid; grid-template-columns: 36px 22px minmax(130px, 210px) 1fr 32px; align-items: center; gap: 14px;
    min-height: 32px; padding: 9px 10px 9px 14px; }
  .knx-row-icon { --mdc-icon-size: 20px; width: 20px; height: 20px; color: var(--secondary-text-color); }
  svg.knx-row-icon { color: var(--warning-color, #ffa600); }
  .knx-item-name { min-width: 0; }
  .knx-item-name > div:first-child { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .knx-item-name .sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .knx-chips { display: flex; flex-wrap: wrap; gap: 5px 6px; min-width: 0; }
  .knx-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px 3px 3px; border-radius: 8px;
    font: 500 12px/1.2 var(--code-font-family, ui-monospace, monospace); font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--primary-color) 11%, transparent); color: var(--primary-text-color); }
  .knx-chip em { font: 600 10px/1.3 inherit; font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif); font-style: normal;
    padding: 1px 5px; border-radius: 5px; background: var(--card); color: var(--primary-color); }
  .knx-chip.state { --knx-state: var(--success-color, #43a047);
    background: color-mix(in srgb, var(--knx-state) 13%, transparent); }
  .knx-chip.state em { color: var(--knx-state); }
  .knx-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: -8px 0 16px; font-size: 12px;
    color: var(--secondary-text-color); }
  .knx-legend > span:not(.knx-chip) { margin-right: 10px; }
  .knx-legend .knx-chip { font-family: inherit; }
  .knx-layout-row.state .knx-seg.edit { color: var(--success-color, #43a047);
    background: color-mix(in srgb, var(--success-color, #43a047) 13%, transparent); }
  .knx-layout-row.state .knx-seg.edit:focus { background: var(--card); border-color: var(--success-color, #43a047); }
  .knx-none { font-size: 12.5px; color: var(--secondary-text-color); opacity: .8; }
  .knx-edit-btn { width: 32px; height: 32px; --mdc-icon-size: 18px; }
  .knx-on { margin-top: 0; }
  .knx-gateway-field[hidden] { display: none; }
  .knx-scene-address { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 0 0 10px; padding: 12px 14px;
    border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
  .knx-scene-address .grow { flex: 1 1 260px; min-width: 0; }
  .knx-scene-input { width: 110px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--card);
    color: var(--primary-text-color); font: 500 14px var(--code-font-family, ui-monospace, monospace); }
  .knx-scene-input:focus { outline: none; border-color: var(--primary-color); }
  .knx-item.off .knx-chip { opacity: .45; }
  .knx-item.off .knx-row-icon { opacity: .5; }
  .knx-edit .knx-populate { display: inline-flex; align-items: center; gap: 5px; }
  .knx-populate ha-icon { --mdc-icon-size: 16px; }
  .knx-edit { padding: 2px 14px 14px 100px; }
  .knx-edit .actions { margin-top: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .knx-edit .knx-clear-one { color: var(--bad); display: inline-flex; align-items: center; gap: 5px; }
  .knx-clear-one ha-icon { --mdc-icon-size: 16px; }
  .knx-help + .knx-help { margin-top: 6px; }
  .knx-help { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0 4px; padding: 10px 12px; border-radius: 12px;
    font-size: 12.5px; line-height: 1.5; color: var(--secondary-text-color);
    background: color-mix(in srgb, var(--primary-color) 6%, transparent); }
  .knx-help ha-icon { --mdc-icon-size: 18px; flex: none; color: var(--primary-color); margin-top: 1px; }
  .knx-help b { color: var(--primary-text-color); font-weight: 600; }
  .knx-dev-title .knx-dev-add { display: inline-flex; align-items: center; gap: 4px; }
  .knx-dev-add ha-icon { --mdc-icon-size: 16px; }
  .knx-dev-row { grid-template-columns: 32px minmax(130px, 210px) 1fr auto 32px; }
  .knx-dev-row .xpoe-icon { width: 32px; height: 32px; margin: 0; } /* the KNX tile (KNX_SVG) */
  .knx-dev-row .chip { white-space: nowrap; }
  .knx-dev-state { font-style: normal; margin-left: 4px; padding-left: 6px; color: var(--success-color, #43a047);
    border-left: 1px solid color-mix(in srgb, var(--primary-color) 25%, transparent); }
  .knx-dev-empty { display: flex; gap: 14px; align-items: flex-start; padding: 16px; border: 1px dashed var(--line); border-radius: 14px; }
  .knx-dev-empty > ha-icon { --mdc-icon-size: 26px; color: var(--primary-color); flex: none; margin-top: 2px; }
  .knx-dev-empty > div > div:first-child { font-weight: 500; margin-bottom: 2px; }
  .knx-dev-form { padding: 14px 16px 16px; }
  .knx-dev-head { display: grid; grid-template-columns: minmax(180px, 280px) 1fr; gap: 6px 20px; align-items: end; }
  .knx-dev-head .field { margin-top: 0; }
  .knx-dev-head .sub { margin: 0 0 6px; font-size: 12.5px; line-height: 1.45; }
  .knx-dev-channels { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 16px; }
  .knx-dev-ch { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px 12px; background: var(--card); }
  .knx-dev-ch.bad { border-color: var(--bad); }
  .knx-dev-ch-head { display: flex; align-items: center; justify-content: space-between; min-height: 28px; }
  .knx-dev-ch-head .icon-btn.small { width: 28px; height: 28px; --mdc-icon-size: 16px; color: var(--secondary-text-color); }
  .knx-dev-ch-num { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; font-size: 13.5px; }
  .knx-dev-ch-num select { font: inherit; padding: 2px 4px; border: 1px solid var(--line); border-radius: 8px;
    background: var(--card); color: var(--primary-text-color); }
  .knx-dev-fields { display: grid; grid-template-columns: 1fr 1fr; column-gap: 10px; }
  .knx-dev-field { margin-top: 8px; }
  .knx-dev-field > span { font-size: 11.5px; }
  .knx-dev-field input { font-family: var(--code-font-family, ui-monospace, monospace); }
  .knx-dev-field.state > span { color: var(--success-color, #43a047); }
  .knx-dev-field.bad input, .knx-dev-name.bad input { border-color: var(--bad); }
  .knx-dev-error { margin-top: 8px; font-size: 12.5px; color: var(--bad); }
  .knx-dev-more { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 64px; cursor: pointer;
    border-style: dashed; color: var(--primary-color); font: inherit; font-weight: 500; background: transparent; }
  .knx-dev-more:hover { background: color-mix(in srgb, var(--primary-color) 5%, transparent); }
  .knx-dev-more ha-icon { --mdc-icon-size: 18px; }
  .knx-dev-form .actions { margin-top: 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .knx-dev-form .knx-clear-one { margin-left: auto; color: var(--bad); display: inline-flex; align-items: center; gap: 5px; }
  .knx-ch-addr { margin-left: auto; font: 500 11.5px var(--code-font-family, ui-monospace, monospace); color: var(--secondary-text-color); }
  .knx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); column-gap: 12px; }
  .knx-grid .field { margin-top: 10px; }
  .knx-grid .field input { font-family: var(--code-font-family, ui-monospace, monospace); }
  @container knx (max-width: 640px) {
    .knx-layout { grid-template-columns: 1fr; gap: 14px; padding: 16px 14px; }
    .knx-dev-head { grid-template-columns: 1fr; }
    .knx-dev-row { grid-template-columns: 32px 1fr auto 32px; }
    .knx-dev-row .knx-chips { grid-column: 2 / 5; grid-row: 2; }
    .knx-item-row { grid-template-columns: 36px 22px 1fr 32px; row-gap: 8px; }
    .knx-chips { grid-column: 2 / 4; grid-row: 2; }
    .knx-edit { padding-left: 14px; }
  }
  @container knx (max-width: 420px) {
    .knx-layout { padding: 14px 10px; border-radius: 14px; }
    .knx-layout-row { grid-template-columns: 1fr auto; gap: 8px; padding: 5px 4px; }
    .knx-layout-row > ha-icon, .knx-layout-name small { display: none; }
    .knx-layout-name { font-size: 13.5px; }
    .knx-addr { font-size: 13px; padding: 2px; }
    .knx-seg { min-width: 20px; padding: 4px 2px; }
    .knx-seg.edit { width: 28px; }
    .knx-layout-foot { margin: 6px 4px 0; }
    .knx-item-row { padding: 9px 8px 9px 10px; gap: 10px; }
    .knx-chips { grid-column: 1 / -1; }
  }
  .circadian-form .field-row { flex-wrap: wrap; }
  .circadian-form .field { min-width: 180px; }
  .circadian-form .actions { margin: 16px 0 14px; }
  .circadian-form .link { font: inherit; color: var(--primary-color); background: none; border: 0; padding: 0 0 0 4px; cursor: pointer; }
  .svg-icon { width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); fill: currentColor; }
  .chip-sun { --mdc-icon-size: 15px; display: inline-flex; vertical-align: -3px; color: var(--warning-color, #f0a400); }
  .chip-sun.paused { color: var(--disabled-text-color, #9e9e9e); }
  .chip-pack { --mdc-icon-size: 15px; display: inline-flex; vertical-align: -3px; color: var(--primary-color); }
  .ramp { white-space: nowrap; }
  .ramp svg { width: 15px; height: 15px; vertical-align: -3px; fill: currentColor; }
  .mqtt-form .field-row { flex-wrap: wrap; }
  .mqtt-form .field { min-width: 220px; }
  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 20px; overflow: hidden; flex: none; }
  .seg-btn { font: inherit; font-size: 14px; border: 0; background: none; color: var(--primary-text-color); padding: 7px 16px; cursor: pointer; }
  .seg-btn + .seg-btn { border-left: 1px solid var(--line); }
  .seg-btn.active { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .seg-btn:disabled { cursor: default; opacity: .7; }
  .fact-label { font-size: 12px; color: var(--secondary-text-color); }
  .fact-value { font-size: 14px; margin-top: 2px; }
  .fact-link { color: var(--primary-color); cursor: pointer; text-decoration: none; }
  .fact-link:hover { text-decoration: underline; }
  .banner { display: flex; align-items: center; gap: 12px; margin-top: 14px; padding: 12px 14px; border-radius: 10px; line-height: 1.4; }
  .banner.warn { background: rgba(255, 166, 0, .14); }
  .banner.warn > ha-icon { color: var(--warn); }
  .banner.info { background: rgba(var(--rgb-primary-color, 3, 169, 244), .12); }
  .banner.info > ha-icon { color: var(--primary-color); }
  .banner.error { background: rgba(219, 68, 55, .12); }
  .banner.error > ha-icon { color: var(--bad); }
  /* 8 ports in even rows: 4 + 4 where the card is wide enough, else 2 per row, or 1 on a phone; never 3 or 5.
     The card's own width decides (a container), so the sidebar open or closed doesn't matter. */
  .card.mini { container-type: inline-size; }
  .ports { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
  @container (max-width: 880px) { .ports { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @container (max-width: 440px) { .ports { grid-template-columns: minmax(0, 1fr); } }
  .port { border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 4px;
    transition: border-color .3s, box-shadow .3s; }
  .port.identified { border-color: var(--primary-color); box-shadow: 0 0 0 3px rgba(var(--rgb-primary-color, 3, 169, 244), .3);
    animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { box-shadow: 0 0 0 6px rgba(var(--rgb-primary-color, 3, 169, 244), .12); } }
  .port-head { display: flex; align-items: center; gap: 8px; min-height: 32px; }
  .port-name { font-weight: 500; flex: 1; }
  .hl-note { font-size: 11px; font-weight: 500; color: var(--text-primary-color, #fff); background: var(--primary-color);
    padding: 2px 8px; border-radius: 999px; }
  .light { display: flex; align-items: center; gap: 6px; border-radius: 8px; padding: 2px 0; }
  .light.marked { background: rgba(var(--rgb-primary-color, 3, 169, 244), .14); }
  .lamp { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
    background: rgba(127, 127, 127, .12); color: var(--secondary-text-color); }
  .light.on .lamp { color: var(--lamp-on); background: rgba(255, 152, 0, .16); }
  .light.unavailable .lamp { opacity: .45; cursor: default; }
  .light-text { flex: 1; min-width: 0; cursor: pointer; }
  .light-name { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .light-name.unnamed { color: var(--secondary-text-color); font-style: italic; }
  .light-sub { font-size: 12px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .scene-entries { margin-top: 10px; }
  .scene-entry.input-row { grid-template-columns: 28px minmax(0, 1fr) auto auto; }
  .scene-entry { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 8px 0;
    border-top: 1px solid var(--line); }
  .scene-entry ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); justify-self: center; }
  .scene-row { border-top: 1px solid var(--line); }
  .scene-row:first-child, .member-mini + .scene-row { border-top: 0; }
  .scene-row .member { padding: 6px 0; }
  .scene-set { display: flex; align-items: center; gap: 12px; padding: 0 0 8px 21px; }
  .scene-set .slider { flex: 1; min-width: 0; }
  .scene-set .tw { margin-top: 0; flex: none; }
  .scene-pct { flex: none; width: 40px; text-align: right; font-size: 13px; color: var(--secondary-text-color); }
  .scene-set:has(.scene-k) { flex-wrap: wrap; row-gap: 10px; }
  .scene-k { flex: 1 1 100%; min-width: 0; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--secondary-text-color); }
  .scene-kv { flex: none; width: 52px; text-align: right; }
  .k-slider { flex: 1; min-width: 0; height: 8px; margin: 0; border-radius: 4px; border: 1px solid var(--line);
    -webkit-appearance: none; appearance: none; cursor: pointer; }
  .k-slider:disabled { opacity: .5; cursor: default; }
  .k-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%;
    background: var(--card-background-color, #fff); border: 2px solid var(--primary-color); box-shadow: 0 1px 2px rgba(0, 0, 0, .3); }
  .k-slider::-moz-range-thumb { width: 12px; height: 12px; border-radius: 50%;
    background: var(--card-background-color, #fff); border: 2px solid var(--primary-color); box-shadow: 0 1px 2px rgba(0, 0, 0, .3); }
  .k-slider::-moz-range-track { background: transparent; }
  .scene-members { max-height: 380px; }
  .field .choice .seconds { display: flex; align-items: center; gap: 8px; margin: 6px 0 0; font-size: 13px; }
  .field .choice .seconds input { width: 72px; padding: 6px 8px; flex: none; margin: 0; }
  .field > .seconds { display: flex; align-items: center; gap: 8px; font-size: 13px; }
  .field > .seconds input { width: 96px; flex: none; margin: 0; }
  .actions.left { justify-content: flex-start; }
  .tw { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--secondary-text-color); margin-top: 4px; cursor: pointer; user-select: none; }
  .tw.readonly { cursor: default; }
  .tw-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; flex-wrap: wrap; }
  .tw-row .tw { margin-top: 0; }
  .range { margin-left: auto; font: inherit; font-size: 12px; white-space: nowrap; padding: 2px 8px; border-radius: 999px; cursor: pointer;
    display: inline-flex; align-items: center; gap: 4px; line-height: 16px;
    color: var(--primary-color); background: rgba(var(--rgb-primary-color, 3, 169, 244), .1); border: 1px solid rgba(var(--rgb-primary-color, 3, 169, 244), .35); }
  span.range { cursor: default; }
  .range.custom { color: #e65100; background: rgba(255, 152, 0, .12); border-color: rgba(255, 152, 0, .45); }
  .field-row { display: flex; gap: 12px; }
  .field-row .field { flex: 1; }
  .field input:disabled { opacity: .7; }
  .grow-row { display: grid; grid-template-columns: 34px minmax(120px, 200px) 1fr 140px; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid var(--line); }
  .grow-row.group-level { border-top: 0; margin-top: 8px; }
  .grow-row.on .lamp { color: var(--lamp-on); background: rgba(255, 152, 0, .16); }
  .grow-row.partly .lamp { color: var(--lamp-on); box-shadow: inset 0 0 0 1.5px var(--lamp-on); background: transparent; }
  .gr-name { min-width: 0; }
  .gr-pct { font-size: 13px; text-align: right; color: var(--secondary-text-color); }
  .gr-pct b { color: var(--primary-text-color); font-weight: 500; }
  .slider { width: 100%; accent-color: var(--primary-color); }
  .slider.own { accent-color: rgba(var(--rgb-primary-color, 3, 169, 244), .55); }
  .members { max-height: 320px; overflow-y: auto; border: 1px solid var(--line); border-radius: 8px; padding: 0 10px 4px; }
  .member-mini { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); margin: 0 -10px; padding: 6px 10px 3px;
    position: sticky; top: 0; z-index: 1; background: var(--card); border-bottom: 1px solid var(--line); }
  .members-block { margin-top: 14px; }
  .members-label { font-size: 12px; color: var(--secondary-text-color); margin-bottom: 4px; }
  .member { display: flex; align-items: center; gap: 8px; padding: 3px 0; font-size: 14px; cursor: pointer; }
  .member input { width: auto; margin: 0; flex: none; }
  .group-chip { display: inline-flex; align-items: center; gap: 4px; margin-top: 3px; max-width: 100%; font: inherit; font-size: 11px;
    padding: 1px 8px 1px 5px; border-radius: 999px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    color: #00796b; background: rgba(0, 150, 136, .1); border: 1px solid rgba(0, 150, 136, .4); --mdc-icon-size: 13px; }
  .group-chip + .group-chip { margin-left: 4px; }
  .group-chip:hover { background: rgba(0, 150, 136, .18); }
  .group-icon { color: #00897b; }
  .group-card { transition: box-shadow .4s, border-color .4s; }
  .group-card.target, .scene-card.target { border-color: #00897b; box-shadow: 0 0 0 3px rgba(0, 150, 136, .25); }
  .hide-row { margin-top: 16px; color: var(--primary-text-color); font-size: 14px; }
  .hide-note { margin-top: 4px; }
  .member.taken { cursor: default; color: var(--disabled-text-color, #9e9e9e); }
  .member .sub { margin-left: auto; font-size: 12px; }
  @media (max-width: 600px) { .grow-row { grid-template-columns: 34px 1fr 90px; } .grow-row .slider { grid-column: 1 / -1; } }
  .cct-bar { height: 14px; border-radius: 7px; margin-top: 16px; border: 1px solid var(--line); }
  .cct-labels { display: flex; justify-content: space-between; font-size: 11px; color: var(--secondary-text-color); margin-top: 3px; }
  .tw input { position: absolute; opacity: 0; pointer-events: none; }
  .switch { position: relative; width: 32px; height: 18px; border-radius: 9px; background: rgba(127, 127, 127, .4); flex: none; transition: background .2s; }
  .switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform .2s; }
  .tw input:checked + .switch { background: var(--primary-color); }
  .tw input:checked + .switch::after { transform: translateX(14px); }
  .tw input:disabled + .switch { opacity: .6; }
  .tw input:focus-visible + .switch { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .icon-btn { flex: none; width: 40px; height: 40px; border-radius: 50%; border: 0; background: none; color: var(--secondary-text-color);
    cursor: pointer; display: grid; place-items: center; }
  .icon-btn.small { width: 32px; height: 32px; }
  .icon-btn:hover:not(:disabled), .lamp:hover:not(:disabled) { background: rgba(127, 127, 127, .24); }
  .light.on .lamp:hover:not(:disabled) { background: rgba(255, 152, 0, .28); }
  .icon-btn:disabled { opacity: .35; cursor: default; }
  .toolbar .icon-btn { color: inherit; }
  .btn { font: inherit; font-weight: 500; border: 0; border-radius: 20px; padding: 9px 18px; cursor: pointer; white-space: nowrap;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .btn.secondary { background: none; color: var(--primary-color); }
  .btn.danger { background: var(--bad); color: #fff; }
  .menu { display: flex; flex-direction: column; margin: 4px -12px 0; }
  .facts + .menu { margin-top: 20px; } /* a switch's Manage… dialog: a line's space between its facts and its items */
  .menu-item { display: flex; align-items: flex-start; gap: 14px; text-align: left; font: inherit; color: inherit; background: none;
    border: 0; border-radius: 10px; padding: 10px 12px; cursor: pointer; }
  .menu-item:hover:not(:disabled) { background: rgba(127, 127, 127, .14); }
  .menu-item:disabled { opacity: .4; cursor: default; }
  .menu-item > ha-icon { margin-top: 2px; color: var(--secondary-text-color); }
  .menu-item.danger-text, .menu-item.danger-text > ha-icon { color: var(--bad); }
  .menu-item .sub { display: block; font-weight: 400; }
  .card.mini.focused { box-shadow: 0 0 0 2px var(--primary-color); }
  .choice { display: flex; align-items: flex-start; gap: 10px; padding: 6px 0; cursor: pointer; }
  .field .choice input { width: auto; margin: 3px 0 0; padding: 0; flex: none; accent-color: var(--primary-color); }
  .choice .sub { display: block; }
  .dmx-check { margin-top: 6px; min-height: 1.4em; }
  .bad-text { color: var(--bad); }
  .chevron { margin: 0 -8px 0 -8px; }
  .settings-fold { border-top: 1px solid var(--line); margin-top: 8px; }
  .fold-head { display: flex; align-items: center; gap: 10px; padding: 14px 0; }
  .fold-head:hover .fold-title { color: var(--primary-color); }
  .fold-chevron { --mdc-icon-size: 22px; color: var(--secondary-text-color); margin-left: -4px; }
  .fold-icon { --mdc-icon-size: 22px; color: var(--secondary-text-color); }
  .fold-title { font-size: 16px; font-weight: 500; }
  .fold-body { padding: 0 0 8px 32px; }
  .rs485-board { display: flex; flex-wrap: wrap; gap: 16px; margin: 12px 0 16px; }
  .rs485-pair { flex: 1 1 260px; border: 1px solid var(--line); border-radius: 12px; padding: 16px 16px 18px;
    background: rgba(127, 127, 127, .05); display: flex; flex-direction: column; gap: 16px; }
  .rs485-terms { display: flex; gap: 8px; }
  .rs485-term { flex: 1; border-radius: 8px; padding: 12px 10px; border: 2px solid var(--line); text-align: center; }
  .rs485-term.rs485-data2 { border-color: var(--primary-color); }
  .rs485-term.rs485-dmx { border-color: var(--warn); }
  .rs485-ch { font-size: 15px; font-weight: 600; font-family: monospace; }
  .rs485-role { font-size: 12px; color: var(--secondary-text-color); margin-top: 3px; }
  .rs485-term.rs485-dmx .rs485-role { color: var(--warn); }
  .rs485-ports { display: flex; gap: 8px; }
  .rs485-port { flex: 1; font-size: 14px; font-weight: 500; line-height: 1.5; }
  .rs485-port .sub { margin-top: 2px; }
  .rs485-port.whole { text-align: center; padding-top: 10px; border-top: 2px solid var(--line); }
  .rs485-pair .seg { align-self: flex-start; }
  .set-row.muted { opacity: .5; }
  .rs485-save { border-top: 1px solid var(--line); padding-top: 10px; }
  .sub-card { border: 1px solid var(--line); border-radius: 12px; padding: 2px 16px 6px; margin: 0 0 12px;
    background: rgba(127, 127, 127, .05); }
  .sub-card h4 { font-size: 16px; margin: 12px 0 2px; }
  .sub-card h4 + .set-row, .sub-card h4 + div > .set-row:first-child { border-top: 0; }
  .fold { cursor: pointer; user-select: none; }
  .summary { margin-top: 12px; }
  .summary b { color: var(--primary-text-color); font-weight: 500; }
  .summary.link { display: block; font: inherit; font-size: 13px; color: var(--primary-color); background: none; border: 0; padding: 0; cursor: pointer; }
  .summary.link:hover { text-decoration: underline; }
  .fold-bar { display: flex; justify-content: flex-end; gap: 4px; margin: -8px 0 8px; }
  .btn.small { padding: 6px 12px; font-size: 13px; }
  .btn:disabled { opacity: .5; cursor: default; }
  .actions { margin-top: 12px; }
  .buttons-card { margin-top: 32px; }
  .packs { display: flex; flex-direction: column; gap: 12px; margin-top: 10px; }
  .pack { border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px 2px; }
  .pack.offline { border-color: var(--warn); }
  .pack-head { display: flex; align-items: center; gap: 12px; padding: 4px 0 8px; }
  .pack-head ha-icon { --mdc-icon-size: 22px; color: var(--secondary-text-color); width: 28px; text-align: center; }
  .pack-head h4 { margin: 0; } /* its own section, below the scenes and their New scene */
  .master-block + .master-block { margin-top: 40px; }
  .master-title { margin: 0 0 12px 4px; }
  .apps { display: flex; flex-direction: column; gap: 4px; }
  .app { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
  .app:last-child { border-bottom: 0; }
  .app ha-icon { color: var(--primary-color); }
  .qr-box { display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
  .qr { width: 180px; height: 180px; image-rendering: pixelated; border-radius: 8px; background: #fff; flex: none; }
  .qr-box h4 { margin-top: 0; }
  .code { font-size: 18px; letter-spacing: .5px; }
  .scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, .45); display: grid; place-items: center; z-index: 10; padding: 16px; }
  .dialog { background: var(--card); color: var(--primary-text-color); border-radius: 16px; padding: 20px 24px; width: 100%; max-width: 460px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, .3); max-height: calc(100% - 32px); overflow-y: auto; }
  .dialog.wide { max-width: 620px; }
  .xpoe-ports { display: flex; flex-direction: column; gap: 10px; margin: 12px 0 8px; }
  .xpoe-port { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
  .xpoe-port-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 4px; }
  .xpoe-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; }
  .xpoe-table th, .xpoe-table td { text-align: left; vertical-align: top; padding: 4px 8px 4px 0; overflow-wrap: anywhere; }
  .xpoe-table thead th { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
  .xpoe-table tbody th { width: 30%; font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
  .dialog-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
  .dialog-head h2 { flex: 1; font-size: 18px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
  .field { display: block; margin-top: 14px; }
  .field span { display: block; font-size: 12px; color: var(--secondary-text-color); margin-bottom: 4px; }
  .field input, .field select { width: 100%; font: inherit; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--line);
    background: var(--primary-background-color); color: var(--primary-text-color); }
  .field input:focus, .field select:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; }
  .dmx-unit { font: inherit; font-size: 13px; padding: 4px 8px; border-radius: 8px; border: 1px solid var(--line);
    background: var(--card); color: var(--primary-text-color); }
  .dmx-status { align-items: center; }
  .dmx { --dmx-row: 18px; display: flex; gap: 8px; margin-top: 16px; }
  .dmx-labels { display: grid; grid-auto-rows: var(--dmx-row); row-gap: 2px; flex: none; width: 128px; }
  .dmx-label { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden;
    display: flex; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
  .dmx-label span { color: var(--primary-text-color); overflow: hidden; text-overflow: ellipsis; }
  .dmx-grid { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(16, 1fr); grid-auto-rows: var(--dmx-row); gap: 2px; }
  .dmx-cell { border: 1px solid var(--line); border-radius: 3px; cursor: pointer; min-width: 0; }
  .dmx-cell.on { border-color: transparent; }
  .dmx-cell.fixed { box-shadow: inset 0 0 0 2px var(--warn); }
  .dmx-cell.sel { outline: 2px solid var(--primary-text-color); outline-offset: -1px; }
  .dmx-info { margin-top: 12px; min-height: 20px; font-size: 14px; }
  .dmx-legend { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 10px; }
  .dmx-legend span { display: inline-flex; align-items: center; gap: 6px; }
  .dmx-legend .dmx-cell { display: inline-block; width: 12px; height: 12px; cursor: default; }
  @media (max-width: 600px) {
    .inner { padding: 12px; }
    .dmx-labels { width: 32px; }
    .dmx-label span { display: none; }
    .ports { grid-template-columns: 1fr 1fr; }
    .facts { gap: 8px 20px; }
  }
  @media (max-width: 420px) { .ports { grid-template-columns: 1fr; } }
`;

// A page that loaded an older version keeps that one until it is reloaded.
if (!customElements.get("netroni-panel")) customElements.define("netroni-panel", NetroniPanel);
