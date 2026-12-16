# Implementation notes

## Sampling budget

The animation loop calls a screen model with wall time. `TimeModel` gates and scales elapsed time for play, pause, or fast mode. `SampleClock` keeps the fractional remainder when converting accepted time to whole samples at 20,480 Hz. A 60 Hz frame schedules about 341 samples. The ordinary cap is 0.25 simulated seconds, or 5,120 samples per frame. Filtering's explicit 10× mode uses a 5-second simulated-time cap, or 102,400 samples. Time beyond the cap is discarded so a backgrounded tab does not acquire a backlog.

A sample evaluates the source and seeded noise, mixes with the reference, updates the filter cascades, and writes history. Lab clips the detector input and preserves the unclipped voltage for its scope. Buffers are Float64Array rings. The bridge keeps mutable complex scratch, noise keeps pole state and a spare Gaussian, and spectra reuse FFT and Hann buffers. Model properties publish at batch boundaries. FFT work occurs on complete acquisitions and model or view settings may rebuild buffers outside the per-sample loop.

## Scope and chart updates

The scope keeps signal values and carrier phase in separate, synchronized rings. For a given view window, the trigger search walks backward to the newest falling phase wrap that has the whole requested record after it. It copies chronological samples into caller-provided scratch. If the history is too short or no wrap qualifies, it copies the newest available samples. The common trigger aligns traces and keeps the waveform stationary while the sample clock advances.

An 80-sample block average feeds time histories at 256 Hz. Scenery views throttle time traces and the phasor trail to 30 redraws per wall-clock second. Spectra and the Filtering histogram target 5 Hz. Changing the shared voltage axis can redraw the histogram sooner to keep it aligned. Gain and scaling plots respond to settings or recorded measurements. The Lab response plots consume recorded rows and update when the notebook changes.

The PDOM carries localized chart descriptions, readouts, and changes such as a recorded sample or a cleared overload. A redraw produces no per-point announcement.

## Screens and layout

Five screens share the sampling and demodulation core in `src/common/model/`, shared charts/helpers in `src/common/view/`, custom instrument controls in `src/common/controls/`, and template-owned `src/common/TimeModel.ts`:

- `src/signal-and-noise/` — `SignalAndNoiseScreen`, `SignalAndNoiseModel`, `SignalAndNoiseScreenView`
- `src/mixing/` — `MixingScreen`, `MixingModel`, `MixingScreenView`
- `src/filtering/` — `FilteringScreen`, `FilteringModel`, `FilteringScreenView`
- `src/phase/` — `PhaseDetectionScreen`, `PhaseDetectionModel`, `PhaseDetectionScreenView`
- `src/lab/` — `VirtualExperimentScreen`, `VirtualExperimentModel`, `VirtualExperimentScreenView`, and scenarios under `src/lab/model/scenarios/` (`ChoppedLightScenario.ts`, `BridgeScenario.ts`, `RcFilterScenario.ts`)

## Preferences and query parameters

`src/preferences/lockInAmplifierQueryParameters.ts` declares two public startup query parameters:

- `mainsFrequency` — `50` or `60` Hz (default `60`), surfaced at runtime in Preferences → Simulation via `src/preferences/LockInAmplifierPreferencesModel.ts` and `src/preferences/LockInAmplifierPreferencesNode.ts` and passed to `SignalAndNoiseScreen` and `VirtualExperimentScreen` from `src/main.ts`.
- `seed` — integer PRNG seed (default `1`) for reproducible noise streams and Lab hidden parameters.

## Disposal

`src/common/view/DisposalBag.ts` collects Property links, listeners, and owned children for deterministic teardown. Every screen model disposes its composed `TimeModel` (`timer.dispose()`) alongside its Properties. Charts (`ScopeChartNode`, `StripChartNode`, `SpectrumChartNode`, `BodePlot`, `NoiseScalingPlot`, `HistogramNode`, `PhasorPlane`, `LabResponsePlots`), controls (`RotaryKnob`, `RotarySwitch`, `BlockDiagramNode`, `LockInAmplifierNumberControl`, `TimeConstantControl`, `SlopeRadioButtonGroup`, `ReadoutRow`), and all five `*ScreenSummaryContent` classes unlink from still-live models when disposed.

## Testing

Requires Node >= 26 (`engines.node` / `devEngines.runtime`).

- **Unit & leak tests** (`npm test`, Vitest with `happy-dom` and `--expose-gc`): signal-pipeline, filter, noise, spectrum, and screen-model tests under `tests/common/`, `tests/TimeModel.test.ts`, and `tests/memory-leak.test.ts` (using template-owned `tests/helpers/memoryLeak.ts` to cover models, charts, controls, all five screen summaries, and composed `TimeModel` disposal).
- **Architecture & Biome plugins:** `tests/architecture.node-test.ts` and `tests/biome-plugins.node-test.ts` (`npm run test:architecture`), plus `npm run check:architecture` and `npm run check:unused`.
- **Browser, fuzz & soak:** keyboard Playwright tests in `tests/browser/keyboard.spec.ts`, pointer/keyboard fuzz in `tests/fuzz/fuzz.spec.ts` (`npm run test:fuzz`), and headless/browser memory soaks in `tests/soak/headless.soak.ts` and `tests/soak/browser.spec.ts` (`npm run test:soak`).
