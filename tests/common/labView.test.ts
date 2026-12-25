import type { Node } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import { VirtualExperimentModel } from "../../src/lab/model/VirtualExperimentModel.js";
import { DataTableNode } from "../../src/lab/view/DataTableNode.js";
import { LockInFrontPanelNode } from "../../src/lab/view/LockInFrontPanelNode.js";
import { lab, labA11y, voltageReadout } from "../../src/lab/view/labText.js";
import { notebookCsv } from "../../src/lab/view/notebookCsv.js";

function acquire(model: VirtualExperimentModel, seconds: number): void {
  for (let time = 0; time < seconds; time += 0.25) {
    model.step(0.25);
  }
}

function descendants(node: Node): Node[] {
  return [node, ...node.children.flatMap(descendants)];
}

function paragraphs(node: Node): string[] {
  return descendants(node).flatMap(({ accessibleParagraph }) => {
    const text = accessibleParagraph as unknown;
    if (typeof text === "string") {
      return [text];
    }
    return text ? [(text as { value: string }).value] : [];
  });
}

describe("Lab view text", () => {
  it("shows no number beyond the display range", () => {
    expect(voltageReadout(0.0999, 0.05)).toBe("99.900 mV");
    expect(voltageReadout(-0.2048, 0.05)).toBeNull();
  });

  it("describes both channels, the lamps and the settling time", () => {
    const model = new VirtualExperimentModel();
    const panel = new LockInFrontPanelNode(model);
    acquire(model, 0.25);
    panel.update();
    expect(paragraphs(panel).some((text) => /^Settling\. .* in 2 seconds\.$/.test(text))).toBe(true);
    acquire(model, 2);
    model.firstDisplayProperty.value = "r";
    panel.update();
    const settled = paragraphs(panel);
    expect(settled.some((text) => /^Channel A, R: 0\.6\d+ V$/.test(text))).toBe(true);
    expect(settled.some((text) => /^Channel B, Y: -?[\d.]+ V$/.test(text))).toBe(true);
    expect(settled).toContain(labA11y.settledStringProperty.value);
    expect(settled).toContain(labA11y.inputOkStringProperty.value);
    model.sensitivityProperty.value = 0.05;
    panel.update();
    const over = paragraphs(panel);
    expect(over).toContain(`Channel A, R: ${labA11y.overRangeStringProperty.value}`);
    expect(over).toContain(labA11y.outputOverloadStringProperty.value);
    model.chopperFrequencyProperty.value = 211;
    panel.update();
    expect(paragraphs(panel)).toContain(labA11y.unlockStringProperty.value);
  });

  it("exposes the notebook as a table with one visible row per record", () => {
    const model = new VirtualExperimentModel();
    const node = new DataTableNode(model, 480);
    const table = descendants(node).find(({ tagName }) => tagName === "table");
    expect(table?.pdomVisible).toBe(false);
    acquire(model, 2);
    model.record();
    expect(table?.pdomVisible).toBe(true);
    const rows = (table?.children ?? []).filter(({ tagName, pdomVisible }) => tagName === "tr" && pdomVisible);
    expect(rows).toHaveLength(2);
    const text = (row: Node | undefined) =>
      row?.children.filter(({ pdomVisible }) => pdomVisible).map(({ innerContent }) => String(innerContent)) ?? [];
    expect(text(rows[0]).slice(0, 2)).toEqual(["Row", "Reference frequency (Hz)"]);
    expect(text(rows[1]).slice(0, 4)).toEqual(["1", "137", "0", "1"]);
    expect(text(rows[1])).toHaveLength(text(rows[0]).length);
  });

  it("exports a UTF-8 file with plain headers and full-precision values", () => {
    const model = new VirtualExperimentModel();
    model.selectScenario("bridge");
    model.strainTrimProperty.value = 0.0005;
    acquire(model, 2);
    model.record();
    const csv = notebookCsv("bridge", model.rowsProperty.value);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const [heading, row, ...rest] = csv.slice(1).split("\r\n");
    expect(rest).toEqual([]);
    expect(heading).toBe(
      '"Reference frequency (Hz)","Reference phase (degrees)","Harmonic","X (V)","Y (V)","R (V)","Output angle (degrees)","R-trim (microstrain)","C-trim (pF)","Input clipped"',
    );
    const cells = row?.split(",").map(Number) ?? [];
    expect(cells).toHaveLength(10);
    expect(cells[0]).toBeCloseTo(2500);
    expect(cells[3]).toBe(model.rowsProperty.value[0]?.x);
    expect(cells[7]).toBeCloseTo(500);
    expect(lab.csvFilenameStringProperty.value).toMatch(/\.csv$/);
  });
});
