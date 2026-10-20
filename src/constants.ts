// Single source of truth for vector sizes and OSC ports shared by every module.
// Constants only; nothing here may import from engines or do I/O.
export const N_FEATURES = 6;
export const N_OUTPUTS = 6;

/** Everything runs on one machine; OSC never leaves localhost. */
export const OSC_HOST = "127.0.0.1";
export const WEKINATOR_IN_PORT = 6448;
export const WEKINATOR_OUT_PORT = 12000;
export const SUPERCOLLIDER_PORT = 57120;
/** moss.scd reports back here: /moss/alive, once per interval, carrying how many /moss/params it received. */
export const SUPERCOLLIDER_HEARTBEAT_PORT = 57140;
export const SUPERCOLLIDER_HEARTBEAT_INTERVAL_MS = 1_000;
