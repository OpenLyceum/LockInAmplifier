# Lock-In Amplifier — Implementation Notes

Developer-facing notes on the discrete sampling pipeline, chart throttling, preferences and
disposal. Signal processing equations and Lab experiments are in [model.md](./model.md).

## Architecture

Five screens share the `20,480 Hz` sampling and demodulation core in `src/common/model/`, charts,
`TimeConstantControl`, `SlopeRadioButtonGroup`, `BlockDiagramNode` and `DisposalBag` in
`src/common/view/`, hardware controls (`RotaryKnob`, `RotarySwitch`, `PanelButton`) in
`src/common/controls/`, and `src/common/TimeModel.ts`:

- `src/signal-and-noise/` — `SignalAndNoiseScreen`, `SignalAndNoiseModel`, `SignalAndNoiseScreenView`
- `src/mixing/` — `MixingScreen`, `MixingModel`, `MixingScreenView`
- `src/filtering/` — `FilteringScreen`, `FilteringModel`, `FilteringScreenView`
- `src/phase/` — `PhaseDetectionScreen`, `PhaseDetectionModel`, `PhaseDetectionScreenView`
- `src/lab/` — `VirtualExperimentScreen`, `VirtualExperimentModel`, `VirtualExperimentScreenView`,
  and scenarios under `src/lab/model/scenarios/` (`ChoppedLightScenario.ts`, `BridgeScenario.ts`,
  `RcFilterScenario.ts`)

## Key design decisions

- **Fractional-remainder `SampleClock` with frame caps.** `TimeModel` gates and scales wall `dt`;
  `SampleClock` converts accepted time into integer samples at `20,480 Hz` (`~341` samples per
  `60 Hz` frame) while carrying sub-sample remainder across frames. Ordinary frames cap at `0.25 s`
  (`5,120` samples) and Filtering's explicit `10×` mode caps at `5 s` (`102,400` samples), dropping
  excess time so backgrounded tabs never build a backlog.
- **Zero-allocation inner loop; batch-boundary publishing.** Per-sample work (source + seeded
  noise, reference mixing, filter cascade updates, `Float64Array` ring writes) reuses scratch
  complex/pole/FFT/Hann buffers and publishes Axon Properties only at batch boundaries. On the Lab
  screen, input clipping applies to the detector path while the scope retains the unclipped
  waveform.
- **Phase-wrap scope triggering and decimated history.** Synchronized signal and carrier-phase ring
  buffers let the scope search backward for the newest falling phase wrap with a full window after
  it, keeping traces stationary without re-simulating. An 80-sample block average feeds `256 Hz`
  strip charts; Scenery views throttle traces and phasor trails to `30 Hz` and spectra/histograms to
  `5 Hz` (redrawing immediately on axis-scale changes).
- **Public startup query parameters (`lockInAmplifierQueryParameters.ts`).**
  - `?mainsFrequency` — `50` or `60` Hz (default `60`), editable live in Preferences → Simulation
    (`LockInAmplifierPreferencesModel` / `LockInAmplifierPreferencesNode`) and wired to Signal and
    Noise and the Lab.
  - `?seed` — integer PRNG seed (default `1`) for reproducible noise streams and Lab unknowns.

## Accessibility and disposal

- Chart descriptions, readouts and discrete state changes (recorded notebook rows, overload clears)
  update in the PDOM without per-sample speech chatter.
- The Lab notebook and reveal grids are drawn without accessible content. `accessibleTable.ts` builds a
  matching HTML table with row and column headers. Channel displays, lamps and the settling time have
  paragraphs beside their controls.
- `DisposalBag` (`src/common/view/DisposalBag.ts`) collects Property links, input listeners and
  owned child nodes for deterministic teardown across all chart nodes, rotary controls and the five
  `*ScreenSummaryContent` classes; each screen model disposes its composed `TimeModel`.

## Testing

- `tests/common/` — `lockInMath`, `sampling`, `demodulator`, `lowPassCascade`, `harmonics`, `noise`,
  `outputNoise`, `spectrum`, `scenarios`, `performance`, and per-screen model suites
  (`signalAndNoiseModel`, `mixingModel`, `filteringModel`, `phaseModel`, `labModel`), plus `rcAnalysis` and `labView`.
- `tests/TimeModel.test.ts` and `tests/memory-leak.test.ts` — clock unit tests and WeakRef/GC
  disposal across all models, charts, controls and screen summaries.
- `tests/browser/keyboard.spec.ts` (`npm run test:browser`) — Playwright keyboard interaction
  checks on rotary controls and screens. `tests/browser/layout.spec.ts` checks panel bounds on every
  screen in every language.
