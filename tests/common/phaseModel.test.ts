import { describe, expect, it } from "vitest";
import { PhaseDetectionModel } from "../../src/phase/model/PhaseDetectionModel.js";

function advance(model: PhaseDetectionModel, seconds: number): void {
  for (let frame = 0; frame < seconds * 60; frame++) {
    model.step(1 / 60);
  }
}

describe("PhaseDetectionModel", () => {
  it("Auto Phase zeroes Y and preserves the magnitude while paused", () => {
    const model = new PhaseDetectionModel();
    advance(model, 1);
    const magnitude = model.rProperty.value;
    model.timer.isPlayingProperty.value = false;
    model.autoPhase();
    expect(model.yProperty.value).toBeCloseTo(0, 12);
    expect(model.xProperty.value).toBeCloseTo(magnitude, 12);
    expect(model.rProperty.value).toBeCloseTo(magnitude, 12);
    model.dispose();
  });

  it("advances by 180 degrees in 1.0 ± 0.05 seconds at +0.5 Hz detune", () => {
    const model = new PhaseDetectionModel();
    model.densityProperty.value = 0;
    model.detuneProperty.value = 0.5;
    advance(model, 2);
    const start = model.timer.timeProperty.value;
    let previous = model.thetaProperty.value;
    let traveled = 0;
    while (traveled < Math.PI && model.timer.timeProperty.value - start < 1.05) {
      model.step(1 / 120);
      const angle = model.thetaProperty.value;
      traveled += Math.atan2(Math.sin(angle - previous), Math.cos(angle - previous));
      previous = angle;
    }
    expect(traveled).toBeGreaterThanOrEqual(Math.PI);
    expect(Math.abs(model.timer.timeProperty.value - start - 1)).toBeLessThanOrEqual(0.05);
    model.dispose();
  });

  it("restores Θ = φ − θ when the detune returns to zero", () => {
    const model = new PhaseDetectionModel();
    model.densityProperty.value = 0;
    advance(model, 0.5);
    model.detuneProperty.value = 1;
    advance(model, 0.3);
    model.detuneProperty.value = 0;
    advance(model, 1);
    expect(Math.abs(model.thetaProperty.value - model.signalPhaseProperty.value)).toBeLessThan(0.01);
    expect(model.signalFrameAngleProperty.value).toBeCloseTo(model.signalPhaseProperty.value, 10);
    model.dispose();
  });

  it("ignores Auto Phase in single mode, where Y is not measured", () => {
    const model = new PhaseDetectionModel();
    advance(model, 0.5);
    model.modeProperty.value = "single";
    model.autoPhase();
    expect(model.referencePhaseProperty.value).toBe(0);
    model.modeProperty.value = "dual";
    model.autoPhase();
    expect(model.referencePhaseProperty.value).not.toBe(0);
    model.dispose();
  });
});
