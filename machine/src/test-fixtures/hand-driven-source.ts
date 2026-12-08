// HandDrivenSource: a SignalSource for tests whose readings are pushed by the
// test itself, so timing is fully under the test's control. Test support only;
// never imported by the engine.
import type { Frame, SignalSource } from "../signal/index.js";

export class HandDrivenSource implements SignalSource {
  running = false;
  private readonly listeners: ((frame: Frame) => void)[] = [];

  constructor(private readonly channelCount = 4) {}

  start(): void {
    this.running = true;
  }

  stop(): void {
    this.running = false;
  }

  onFrame(listener: (frame: Frame) => void): void {
    this.listeners.push(listener);
  }

  /** Sends one reading at signal time `t`, every channel at `value` mV. */
  push(t: number, value = 0): void {
    const channels = new Array<number>(this.channelCount).fill(value);
    for (const listener of this.listeners) listener({ t, channels });
  }
}
