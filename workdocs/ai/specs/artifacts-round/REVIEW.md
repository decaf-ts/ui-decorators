# Review: artifacts round (open ui-decorators tickets)

Scope: `git diff d6eae77..HEAD` (commits `ac83e3c`, `6cdaa5f`), `workdocs/ai/specs/artifacts-round/REPORT.md`,
and the artifacts it closes (moved to `workdocs/ai/artifacts/.history/`) or leaves open.

Code index: `RenderingEngine translate formatByType showWhen hiddenWhen DecafSpinnerOptions DecafToastOptions DecafModalOptions` -> not used: project has no `.codegraph/` index; checked with Read/Grep and `tsc` probes.

## Gates (at HEAD 6cdaa5f, dependencies installed)

- `npm run lint` -> PASS (`eslint .`, 0 errors).
- `npm run test:circular` -> PASS ("no circular dependency was found in your project").
- `npm run build` -> PASS ("Scripts built successfully").
- `npm run test:all` -> PASS (`Test Suites: 28 passed, 28 total; Tests: 602 passed, 602 total`).
- `TZ=America/Sao_Paulo npx jest tests/unit/ui.utils.test.ts --runInBand` -> PASS (38 tests).
- `npx markdown-include ./workdocs/readme-md.json` -> no diff; committed `README.md` matches `workdocs/` sources.

## Tickets / artifacts

- **TICKET-17-12-2026-01 (ActionRoles close)** — met: `ActionRoles.close` in `src/ui/constants.ts`,
  `ActionRole` in `src/ui/types.ts` exported through `src/ui/index.ts`; JSDoc adds `@property close`;
  type+runtime assertions in `tests/unit/ui-contracts.test.ts` (compiled by the `tsconfig.types.json`
  run). Archived.
- **BUG-14-12-2026-02 (month/week/time)** — met: `RenderingEngine.translate` maps `month` -> `date`,
  `week`/`time` -> `string` (`date`/`datetime-local` stay `date`); `parseValueByType` already handled
  them; tests in `rendering-engine.test.ts` and `ui.utils.test.ts`. Archived.
- **BUG-14-12-2026-01 (formatByType date-only shift)** — met: `parseLocalDateValue` parses date-only
  `yyyy-MM-dd` strings with `parseDate(HTML5DateFormat, value)` in local time, used by both
  `formatByType` and `parseValueByType`; tests cover date-only string, `Date`, number and empty value
  and pass under `TZ=America/Sao_Paulo`. Archived.
- **TICKET-14-12-2026-01 (showWhen/hiddenWhen)** — met: `UIVisibilityCondition`/`UIVisibilityWhen`,
  `UIKeys.SHOW_WHEN`/`HIDDEN_WHEN`, `@showWhen`/`@hiddenWhen` with decoration-time validation,
  `getVisibilityConditions`, `props.visibility.when` on `@uielement` and `@uichild` definitions,
  throw without a UI definition, combination with operation gates and `includeHidden`; tests in
  `tests/unit/visibility-conditions.test.ts`; docs in `workdocs/4-Description.md` and
  `workdocs/5-HowToUse.md`. Archived.
- **TICKET-14-12-2026-02 (uion single-key overload)** — met: first overload is
  `UIEventName | (string & {})`, implementation accepts `string`, object overload unchanged, runtime
  unchanged; type test plus metadata test in `ui-contracts.test.ts`; JSDoc example uses the object form
  first. Archived.
- **TICKET-17-12-2026-03 (DecafSpinnerOptions)** — met: typed fields without index signature,
  `DecafSpinnerEventDetail<T>`, `IDecafSpinner.show`/`getOptions` use `DecafSpinnerOptions`; type test
  in `ui-contracts.test.ts`. Archived.
- **TICKET-17-12-2026-04 (DecafModalOptions)** — met: `DecafModalPresentationOptions`,
  `DecafModalOptions<T>` (class/instance/`tag`, `componentProps`, `globals`, `presentation`, no index
  signature), `DecafModalEventDetail<T>` with `ActionRole`; type test covers all three creation forms
  and unknown-key rejection. Optional `IDecafModal` `any` cleanup skipped, allowed by the ticket.
  Archived.
- **TICKET-17-12-2026-02 (DecafToastOptions)** — left open, correctly: everything except `buttons` is
  done (`DecafToastOptions` without index signature, `duration?: number`, optional fields,
  `DecafToastButton`, `DecafToastEventDetail<T>`, `ActionRole`, retyped `DecafToastRole`; type tests
  reject unknown keys), and the note in `workdocs/ai/artifacts/` explains that declaring `buttons` on
  `DecafToastOptions` breaks the consumer `implements IDecafToast`/override compatibility (their local
  `IToastButton` has narrower `color`/`fill`). The flag is acceptable; the ticket stays active with its
  progress note.

## Never-restrict check (consumers compiled against the new package types)

- `for-react`: full `src` compiled with `tsc --noEmit` against the new `lib/types/index.d.mts`
  (paths override, decaf deps from for-react's `node_modules`) -> **0 errors** (baseline 0).
- `for-angular`: full `src` compiled with `tsc --noEmit` against the new types (for-angular's own
  paths kept, decaf deps from for-angular's `node_modules`) -> non-spec/non-stories errors identical to
  baseline (0 new); `.stories.ts` error list identical to baseline (17). The only diff was one
  `@decaf-ts/core` path-mapping artifact of the probe (`SessionRamAdapter.ts`), not a package change.
  Spec files fail identically on both runs from missing jest globals in the probe config, not from the
  package.
- Probed areas: `NgxToast`/`RgxToast implements IDecafToast` (`options`, `show`, `create`, `error`,
  `warn`), `NgxSpinner`/`RgxSpinner implements IDecafSpinner` (`show`, `getOptions`), `DEFAULT_*_OPTIONS`,
  `RenderingFacade.getToast`/`getModal`, `uion` calls, `formatByType`/`parseValueByType` (no direct
  calls in for-react/for-angular for `formatByType`; for-angular's ValidatorFactory still uses its
  local copy), `translate` override in for-angular already matched the new mapping.
- Remaining behavior changes are the requested fixes: `translate(TIME, false)` now `string` and
  date-only strings parsed as local midnight; both agree with for-angular's existing local overrides.

## Documentation

- `workdocs/4-Description.md`, `workdocs/5-HowToUse.md` cover `@showWhen`/`@hiddenWhen` (shape,
  precedence, `includeHidden`, `props.visibility.when`), `uion` object-form guidance and widened
  overload, `ActionRoles.close`/`ActionRole`, `formatByType`/`parseValueByType`/`translate`, and the
  overlay contracts (including the open `buttons` note). `README.md` regenerated with no further diff.
- `workdocs/confluence`, `workdocs/tutorials`, headers/footers: no stale mentions of the changed
  symbols.

## Sensitive data

None found in `d6eae77..HEAD` or in `workdocs/ai/specs/artifacts-round/` and the artifacts.

## Notes

- `workdocs/ai/specs/route-decorators/REVIEW-2.md` (reviewer verdict) was committed in `ac83e3c`;
  harmless.
- `tests/unit/ui-contracts.test.ts` uses `@ts-expect-error` assertions; they are only enforced by the
  `tsconfig.types.json` typecheck that `ui-visibility-typecheck.test.ts` drives (as documented in the
  file header), not by the jest transform alone.

## Coverage

Command: `npm run coverage` (coverage config `workdocs/reports/jest.coverage.config.cjs`), exit 0; the
junit file it dirtied was restored, nothing committed.

Totals against configured `coverageThreshold.global` (branches 60, functions 76, lines 84, statements 82):

| Metric | Total | Threshold | Result |
| --- | ---: | ---: | --- |
| Statements | 91.94% | 82% | PASS |
| Branches | 79.34% | 60% | PASS |
| Functions | 93.56% | 76% | PASS |
| Lines | 92.77% | 84% | PASS |

Files changed by the whole delivery (`a50ab9f..HEAD`):

| File | Stmts | Branch | Funcs | Lines | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| `src/ui/constants.ts` | 100% | 100% | 100% | 100% | |
| `src/ui/types.ts` | 100% | 100% | 100% | 100% | type-only plus `ActionRole` |
| `src/ui/index.ts` | 100% | 100% | 100% | 100% | |
| `src/ui/routes/constants.ts` | 100% | 100% | 100% | 100% | |
| `src/ui/routes/decorators.ts` | 100% | 83.33% | 100% | 100% | one branch (line 97) |
| `src/ui/routes/index.ts` | 100% | 100% | 100% | 100% | |
| `src/ui/routes/readers.ts` | 100% | 100% | 100% | 100% | |
| `src/ui/routes/interfaces.ts`, `src/ui/routes/types.ts`, `src/ui/interfaces/IDecafSpinner.ts` | type-only, no runtime statements | | | | |
| `src/ui/decorators.ts` | 93.39% | 80% | 93.33% | 93.2% | uncovered 103,118 (new), 249,400-401,833,844 (pre-existing) |
| `src/ui/Rendering.ts` | 91.53% | 82.46% | 92.85% | 93.27% | uncovered 322-323,409,460,470,581,1066-1069,1086,1159,1180-1183,1199,1206 (pre-existing paths; the new `SHOW_WHEN`/`HIDDEN_WHEN` cases at 1082-1083 are covered) |
| `src/ui/utils.ts` | 89.7% | 77.67% | 92.85% | 90.32% | uncovered 106-116 (`parseValueByType` Array branch), 265+, all pre-existing; the new `parseLocalDateValue` lines and month/week/time cases are covered |
| `src/ui/visibility.ts` | 97.32% | 90.76% | 92.3% | 98% | uncovered 197,288 (pre-existing); `getVisibilityConditions` covered |
| `src/ui/DecafComponent.ts` | **not measured** | | | | excluded by `coveragePathIgnorePatterns: ["DecafComponent.ts"]` in `jest.config.cjs` (pre-existing exclusion) |

Untested lines/branches that matter:

- `src/ui/decorators.ts:103` — `@showWhen`/`@hiddenWhen` non-string or blank `field` throw is never
  exercised (only the missing-field throw at 105 is tested).
- `src/ui/decorators.ts:118` — decorating without a property key (class/static misuse) throw is untested.
- `src/ui/routes/decorators.ts:97` — the bare-function `handler` branch of `@uiguard(config, inheritKeys, fn)`
  is untested; tests only pass the object `IUiGuardSlots` form (slot decorators and default `{}`).
- `src/ui/DecafComponent.ts` — the new helpers (`resolveEvent`, `resolveHandler`, `writeRegistry`,
  `runRenderHooks`) and the rewritten `parseHandlers`/`parseEvents` have unit tests in
  `tests/unit/decaf-component.test.ts`, but the whole file is excluded from coverage instrumentation, so
  no line/branch data exists for them; the config exclusion predates this delivery and also hides the
  `resolveEvent` async/class/plain branches from the metric.

Judgement: **ok**. All four thresholds pass with margin, every new route/type/constants file is at or
near 100%, and the uncovered lines in `Rendering.ts`/`utils.ts`/`visibility.ts` are pre-existing paths
not introduced here. The new error branches above and the uninstrumented `DecafComponent.ts` are minor
gaps worth closing later, not blockers.

## Tokens

- reviewer: not available (harness exposes no token counters for this run)

VERDICT: APPROVED
