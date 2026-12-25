/** Plain-text column names and CSV text for the notebook. */
import type { TReadOnlyProperty } from "scenerystack/axon";
import type { LabRow, VirtualExperimentModel } from "../model/VirtualExperimentModel.js";
import { lab, sampleLabels } from "./labText.js";

type Scenario = VirtualExperimentModel["scenarioProperty"]["value"];

const degreesPerRadian = 180 / Math.PI;
/** Marks the file as UTF-8 for spreadsheets that otherwise assume a legacy encoding. */
const BYTE_ORDER_MARK = "\uFEFF";

/** Column names without symbols, for exported files and screen readers. */
export const plainHeaders = [
  lab.columnFrequencyStringProperty,
  lab.columnPhaseStringProperty,
  lab.harmonicStringProperty,
  lab.headerXStringProperty,
  lab.headerYStringProperty,
  lab.headerRStringProperty,
  lab.columnThetaStringProperty,
];

export function plainSettingHeaders(scenario: Scenario): TReadOnlyProperty<string>[] {
  switch (scenario) {
    case "choppedLight":
      return [lab.sampleStringProperty];
    case "bridge":
      return [lab.columnTrimRStringProperty, lab.columnTrimCStringProperty];
    case "rcFilter":
      return [];
  }
}

export function settingsFor(row: LabRow): (string | number)[] {
  switch (row.scenario) {
    case "choppedLight":
      return [sampleLabels[row.sample].value];
    case "bridge":
      return [row.strainTrim * 1e6, row.capacitanceTrim * 1e12];
    case "rcFilter":
      return [];
  }
}

/** Full-precision notebook contents. Numbers use a decimal point in every language. */
export function notebookCsv(scenario: Scenario, rows: readonly LabRow[]): string {
  const heading = [...plainHeaders, ...plainSettingHeaders(scenario), lab.csvClippedStringProperty];
  const cells = (values: readonly (string | number)[]) =>
    values.map((value) => (typeof value === "number" ? String(value) : `"${value.replaceAll('"', '""')}"`)).join(",");
  const lines = [
    cells(heading.map((label) => label.value)),
    ...rows.map((row) =>
      cells([
        row.frequency,
        row.phase * degreesPerRadian,
        row.harmonic,
        row.x,
        row.y,
        row.r,
        row.theta * degreesPerRadian,
        ...settingsFor(row),
        Number(row.clipped),
      ]),
    ),
  ];
  return BYTE_ORDER_MARK + lines.join("\r\n");
}
