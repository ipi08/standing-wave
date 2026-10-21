// The engine's configuration: its shape (Config), where it comes from
// (loadConfig: constants.ts today, could be an API or a settings page later)
// and the check that a loaded config can work (checkConfig, which names the
// bad setting). Only entry scripts call loadConfig; everything else is handed
// the values it needs.
import * as constants from "./constants.js";
import { checkMeasurement, type Measurement } from "./measurements/index.js";
import { checkPort } from "./osc/index.js";

export type Config = {
  /** Signal time between readings. */
  readingIntervalMs: number;
  /** What is measured, one number each, in this order. */
  measurements: readonly Measurement[];
  /** How many times a second the latest measurements are sent on. */
  sendRateHz: number;
  /** How many numbers the learning engine sends back. */
  outputCount: number;
  oscHost: string;
  wekinator: { inputPort: number; outputPort: number };
  superCollider: { paramsPort: number; heartbeatPort: number; heartbeatIntervalMs: number };
};

/** Reads the configuration and checks it; rejects, naming the setting, if it cannot work. */
export async function loadConfig(): Promise<Config> {
  const config: Config = {
    readingIntervalMs: constants.READING_INTERVAL_MS,
    measurements: constants.MEASUREMENTS,
    sendRateHz: constants.SEND_RATE_HZ,
    outputCount: constants.N_OUTPUTS,
    oscHost: constants.OSC_HOST,
    wekinator: { inputPort: constants.WEKINATOR_IN_PORT, outputPort: constants.WEKINATOR_OUT_PORT },
    superCollider: {
      paramsPort: constants.SUPERCOLLIDER_PORT,
      heartbeatPort: constants.SUPERCOLLIDER_HEARTBEAT_PORT,
      heartbeatIntervalMs: constants.SUPERCOLLIDER_HEARTBEAT_INTERVAL_MS,
    },
  };
  checkConfig(config);
  return config;
}

export function checkConfig(config: Config): void {
  const requirePositive = (name: string, value: number): void => {
    if (!(value > 0 && Number.isFinite(value))) throw new RangeError(`${name} must be a positive number, got ${value}`);
  };
  requirePositive("READING_INTERVAL_MS", config.readingIntervalMs);
  requirePositive("SEND_RATE_HZ", config.sendRateHz);
  requirePositive("SUPERCOLLIDER_HEARTBEAT_INTERVAL_MS", config.superCollider.heartbeatIntervalMs);
  if (!(Number.isInteger(config.outputCount) && config.outputCount > 0)) {
    throw new RangeError(`N_OUTPUTS must be a whole number above 0, got ${config.outputCount}`);
  }
  if (config.measurements.length === 0) throw new RangeError("MEASUREMENTS is empty");
  config.measurements.forEach((measurement, index) => checkMeasurement(measurement, `MEASUREMENTS[${index}]`));
  for (const port of [
    config.wekinator.inputPort,
    config.wekinator.outputPort,
    config.superCollider.paramsPort,
    config.superCollider.heartbeatPort,
  ]) {
    checkPort(port);
  }
}
