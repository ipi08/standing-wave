// RapidLib smoke test, run standalone (npm run smoke:rapidlib): trains a
// regression on four 2-in/1-out examples and prints its predictions, to check
// the 2018-era library still loads and runs in current Node. No config.
import rapidlib from "rapidlib";

const { Regression } = rapidlib as { Regression: new () => { train(e: unknown[]): boolean; run(i: number[]): number[] } };
const examples = [
  { input: [0, 0], output: [0] },
  { input: [0, 1], output: [1] },
  { input: [1, 0], output: [1] },
  { input: [1, 1], output: [0] },
];
const model = new Regression();
if (!model.train(examples)) throw new Error("RapidLib failed to train");
for (const { input, output } of examples) {
  console.log(`${JSON.stringify(input)} -> ${model.run(input).map((value) => value.toFixed(3))} (wanted ${output})`);
}
