import { describe, expect, it } from "vitest";
import { correctedAngle, cutoffEstimate } from "../../src/lab/model/rcAnalysis.js";

function exactRow(cutoff: number, frequency: number, phase = 0) {
  const ratio = frequency / cutoff;
  return { frequency, phase, r: 1 / Math.hypot(1, ratio), theta: -Math.atan(ratio) - phase };
}

describe("RC analysis", () => {
  it.each([
    [400, [100, 5000]],
    [400, [100, 1000]],
    [1076, [100, 2000]],
    [150, [100, 1000]],
    [150, [1000]],
  ])("recovers a %s Hz cutoff exactly from noise-free points at %s Hz", (cutoff, frequencies) => {
    expect(cutoffEstimate(frequencies.map((frequency) => exactRow(cutoff, frequency)))).toBeCloseTo(cutoff, 6);
    expect(cutoffEstimate(frequencies.map((frequency) => exactRow(cutoff, frequency, 3)))).toBeCloseTo(cutoff, 6);
  });

  it("favors points near −45° and ignores unusable angles", () => {
    const poor = exactRow(400, 5000);
    poor.theta += 0.02;
    expect(Math.abs(cutoffEstimate([exactRow(400, 390), poor]) / 400 - 1)).toBeLessThan(0.01);
    expect(cutoffEstimate([])).toBeNaN();
    expect(cutoffEstimate([{ frequency: 100, phase: 0, r: 1, theta: 0.01 }])).toBeNaN();
  });

  it("removes the reference phase and wraps the result", () => {
    expect(correctedAngle({ theta: 0, phase: -Math.PI / 4 })).toBeCloseTo(-Math.PI / 4);
    expect(correctedAngle({ theta: 3, phase: 3 })).toBeCloseTo(6 - 2 * Math.PI);
  });
});
