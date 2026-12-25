/** Hidden quantities alongside estimates derived from the current notebook. */
import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { AlignBox, GridBox, Node, RichText, VBox } from "scenerystack/scenery";
import { formatValue, instrumentStrings, instrumentText } from "../../common/view/instrumentText.js";
import Colors from "../../LockInAmplifierColors.js";
import { LAB_SETTINGS, LAB_LAYOUT_SETTINGS as layout } from "../../LockInAmplifierConstants.js";
import { cutoffEstimate } from "../model/rcAnalysis.js";
import type { VirtualExperimentModel } from "../model/VirtualExperimentModel.js";
import { accessibleTable } from "./accessibleTable.js";
import { lab, labA11y, labHeadingFont, labLabelFont, sampleLabels } from "./labText.js";

const units = instrumentStrings.units;
const correction = 2 / Math.PI;
const REVEAL_ROWS = 4;
const notes = {
  choppedLight: lab.lightRevealStringProperty,
  bridge: lab.bridgeRevealStringProperty,
  rcFilter: lab.rcRevealStringProperty,
};

function comparison(model: VirtualExperimentModel): string[][] {
  const scenario = model.scenarioProperty.value;
  const truth = model.reveal();
  const valid = model.rowsProperty.value.filter((row) => !row.clipped && row.harmonic === 1);
  if (scenario === "choppedLight") {
    const measure = (sample: "none" | "A" | "B" | "C") =>
      valid.findLast((row) => row.scenario === scenario && row.sample === sample && row.r > 0)?.r ?? NaN;
    const open = measure("none");
    const asPercent = (value: number) => formatValue(lab.percentStringProperty.value, value * 100, 1);
    return [
      [
        lab.blankAmplitudeStringProperty.value,
        formatValue(units.voltsStringProperty.value, LAB_SETTINGS.LED_INTENSITY * LAB_SETTINGS.OPTICAL_GAIN, 3),
        formatValue(units.voltsStringProperty.value, open / correction, 3),
      ],
      ...(["A", "B", "C"] as const).map((sample) => [
        StringUtils.fillIn(lab.transmissionStringProperty.value, { sample: sampleLabels[sample].value }),
        asPercent(truth[sample] ?? NaN),
        asPercent(measure(sample) / open),
      ]),
    ];
  }
  if (scenario === "bridge") {
    const best = valid.filter((row) => row.scenario === scenario).sort((a, b) => a.r - b.r)[0];
    const strain = (value: number) => formatValue(lab.microstrainStringProperty.value, value * 1e6, 1);
    const capacitance = (value: number) => formatValue(lab.picofaradsStringProperty.value, value * 1e12, 1);
    return [
      [lab.strainStringProperty.value, strain(truth["strain"] ?? NaN), strain(best?.strainTrim ?? NaN)],
      [
        lab.capacitanceStringProperty.value,
        capacitance(truth["strayCapacitance"] ?? NaN),
        capacitance(best?.capacitanceTrim ?? NaN),
      ],
    ];
  }
  const hertz = (value: number) => formatValue(units.hertzStringProperty.value, value, 1);
  return [[lab.cutoffStringProperty.value, hertz(truth["cutoffFrequency"] ?? NaN), hertz(cutoffEstimate(valid))]];
}

export class LabRevealNode extends VBox {
  public constructor(model: VirtualExperimentModel, width: number, visible: TReadOnlyProperty<boolean>) {
    const dataProperty = DerivedProperty.deriveAny(
      [
        model.rowsProperty,
        model.scenarioProperty,
        visible,
        ...Object.values(lab),
        units.voltsStringProperty,
        units.hertzStringProperty,
        units.unavailableStringProperty,
      ],
      () => (visible.value ? comparison(model) : []),
    );
    const columnWidth = width / 3;
    const headings = [lab.parameterStringProperty, lab.truthStringProperty, lab.estimateStringProperty];
    const cell = (text: TReadOnlyProperty<string>, column: number, heading: boolean) =>
      new AlignBox(
        instrumentText(text, {
          font: heading ? labHeadingFont : labLabelFont,
          fill: column === 1 ? Colors.labReadoutColorProperty : Colors.textColorProperty,
          maxWidth: columnWidth - layout.INSET,
        }),
        { preferredWidth: columnWidth, preferredHeight: layout.TABLE_ROW_HEIGHT, xAlign: "left" },
      );
    const grid = new GridBox({
      rows: [
        headings.map((text, index) => cell(text, index, true)),
        ...Array.from({ length: REVEAL_ROWS }, (_, row) =>
          headings.map((_heading, column) =>
            cell(new DerivedProperty([dataProperty], (values) => values[row]?.[column] ?? ""), column, false),
          ),
        ),
      ],
    });
    const noteProperty = DerivedProperty.deriveAny(
      [model.scenarioProperty, ...Object.values(notes)],
      () => notes[model.scenarioProperty.value].value,
    );
    const paragraph = new RichText(noteProperty, {
      font: labLabelFont,
      fill: Colors.mutedTextColorProperty,
      lineWrap: width,
      accessibleParagraph: noteProperty,
    });
    const table = accessibleTable(
      labA11y.revealTableStringProperty,
      headings,
      Array.from(
        { length: REVEAL_ROWS },
        (_, row) => new DerivedProperty([dataProperty], (values): readonly string[] => values[row] ?? []),
      ),
    );
    super({
      visibleProperty: visible,
      align: "left",
      spacing: layout.SECTION_GAP,
      children: [new Node({ children: [grid, table] }), paragraph],
    });
  }
}
