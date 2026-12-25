# Rendering benchmarks (`ui-decorators`)

Opt-in benchmark harness for the metadata-driven `RenderingEngine.toFieldDefinition`
path (SAA-5403 / plan P1-9b). It is benchmark-only: no runtime exports, no CI
workflow, and no default test-run change.

## Commands

Run from this package root:

```sh
npm run build                    # build-scripts --dev (dev build with inline source maps)
npm run bench:rendering          # measure and print (no writes unless --update)
npm run bench:rendering:check    # measure + ratio-based regression check against the fixture
npm run bench:rendering:update   # measure and overwrite the baseline fixture
```

The standard verification contract is `npm run build && npm run bench:rendering:check`.
`npm run build:prod` is also supported: bundle sizes are normalized so dev inline
source maps and prod external maps produce comparable runtime measurements.

The script always runs self-checks (children counts 10/50/nested, tag,
resolved boolean visibility at every depth, and source-map measurement
independence) and exits non-zero when they fail.

## Files

- `bench/fixtures.ts` — generated 10-property, 50-property and nested-child
  benchmark models (with `@id`, `@required`, `@uielement`, `@uichild`).
- `bench/rendering-bench.ts` — runner (`tsx`), stats, memoized reference
  materializer, bundle-size probes, comparison logic.
- `tests/fixtures/bench/rendering-baseline.json` — committed baseline snapshot
  (`rendering-bench@1` schema, issue SAA-5403).

## What is measured

| Workload | Meaning |
| --- | --- |
| `definitionBuild.{10,50,nested}` | current metadata-derived `toFieldDefinition` per render |
| `repeatRender.{10,50,nested}` | repeated renders of the same model instance (batch-normalized per render) |
| `memoizedBuild.{10,50,nested}` | harness-local reference memoization: cached structure cloned + per-instance value refresh |
| `ratios.uncachedOverMemoized.*` | headroom between the current uncached build and the memoized reference (P1-4a target evidence) |

Also recorded: `deterministicIds` (`rendererId` stability with `@id` primary key),
bundle sizes (`lib/cjs/ui/Rendering.cjs`, `lib/esm/ui/Rendering.js`, `lib/cjs`,
`lib/esm` normalized runtime bytes + gzip), and budget ratios.

## Bundle measurement contract

Bundle bytes are measured deterministically, independent of build mode or
source-map emission:

- `*.map` artifacts are excluded from directory totals.
- Every `//# sourceMappingURL=` comment line (both inline
  `data:application/json;base64,...` maps and external `.map` references) is
  stripped from JavaScript/CJS/ESM artifacts before counting bytes and gzipping.
- The baseline records this contract in `bundleMeasurement`; `--check` fails if
  the baseline contract is missing or stale.
- The `bundleSizes.sourceMapIndependent` self-check verifies that adding inline
  or external source-map comment lines does not change measured runtime bytes.

Regenerate the baseline with the same contract after a clean build:
`npm run build && npm run bench:rendering:update`.

## Thresholds and budgets

- `latencyRegressionRatio: 1.5` — a workload's `p50Ms` may not exceed 1.5x the
  snapshot baseline in `--check` mode.
- `bundleGrowthRatio: 1.05` — engine/total runtime artifact byte size may not
  grow more than 5% over the snapshot baseline.
- `memoizationExpectedMinRatio: 1.2` — reference target for P1-4a; the actual
  current ratio is recorded in `ratios` for before/after evidence.

Baseline comparison is ratio-based to absorb machine jitter; `--check` is
opt-in, so CI is never slowed or destabilized by benchmarks. Rebuild `lib/`
before updating bundle baselines with `npm run build` (or `npm run build:prod`).

## P1-4a consumption

P1-4a (`SAA-5409`) runs the same `definitionBuild.*` workloads before and after
the memoization/ids change and reports `ratios.uncachedOverMemoized.*` plus
`deterministicIds` as evidence, updating this snapshot only through the normal
commit gate.
