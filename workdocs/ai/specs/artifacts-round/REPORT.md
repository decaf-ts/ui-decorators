# Report: round 2 — resolve the open ui-decorators artifacts

**Base commit:** d6eae77 (`DECAF-899 fix review round 1`), branch `DECAF-899_improvements`.
**Prompt:** ai-memory page `prompts/ui-decorators-artifacts-s2.md`
(page_id `01a2cc97-330f-75e3-a8ab-1b861a65b06c`, not truncated).
**Implementation commit:** ac83e3c `DECAF-899 resolve open ui-decorators artifacts`
(includes `workdocs/ai/specs/route-decorators/REVIEW-2.md`).
**Code index:** `RenderingEngine translate formatByType showWhen hiddenWhen DecafSpinnerOptions DecafToastOptions DecafModalOptions` ->
not indexed: `codegraph_explore` reports no `.codegraph/` index; located code with Read/Grep.

## Artifacts (per file)

### Archived — fully resolved (moved to `workdocs/ai/artifacts/.history/`)

- **TICKET-17-12-2026-01 (ActionRoles close)** — archive only, as instructed; round 1 added
  `ActionRoles.close`. `ActionRole` (derived union) added in this round for the toast/modal
  contracts.
- **BUG-14-12-2026-02 (month/week/time)** — `src/ui/Rendering.ts` `translate(..., false)` now maps
  `month` to `date`, `week` and `time` to `string` (`date`/`datetime-local` stay `date`).
  `parseValueByType` already handled them from round 1. Added parser/translate pair tests in
  `tests/unit/rendering-engine.test.ts` and `tests/unit/ui.utils.test.ts`.
- **BUG-14-12-2026-01 (formatByType date-only shift)** — `src/ui/utils.ts`: added private
  `parseLocalDateValue`; `formatByType` now parses date-only `yyyy-MM-dd` strings as local midnight
  with `parseDate(HTML5DateFormat, value)` (custom format strings use `parseDate(format, value)`),
  keeping `Date` and number inputs on `new Date(value)`; `parseValueByType`'s date branch uses the
  same helper on the no-format string path. Tests in `tests/unit/ui.utils.test.ts` cover date-only
  string, `Date`, number and empty value; `TZ=America/Sao_Paulo npx jest tests/unit/ui.utils.test.ts`
  passes (38 tests).
- **TICKET-14-12-2026-01 (showWhen/hiddenWhen)** — implemented:
  - `UIVisibilityCondition<T>` (`field?`, `equals?`, `notEquals?`, `predicate?`) and
    `UIVisibilityWhen<T>` (`show?`, `hidden?`) in `src/ui/types.ts`; `UIVisibilityProps.when?`
    exposes the declared conditions on engine output without evaluating them.
  - `@showWhen(condition)` / `@hiddenWhen(condition)` in `src/ui/decorators.ts`, metadata keys
    `UIKeys.SHOW_WHEN` / `UIKeys.HIDDEN_WHEN`; invalid conditions throw `RenderingError` at
    decoration. Conditions require `@uielement`/`@uichild` (render throws otherwise, like other
    gates). Precedence: static operation gates and authored `hidden` stay authoritative in
    `props.visibility.hidden`; dynamic conditions can only hide further; `includeHidden` unchanged.
  - Engine wiring in `src/ui/Rendering.ts` + `getVisibilityConditions` in `src/ui/visibility.ts`
    (exposed on `@uielement` and `@uichild` definitions).
  - Tests in `tests/unit/visibility-conditions.test.ts` (metadata, exposure, precedence, includeHidden,
    `@uichild`, missing UI definition throw, invalid shapes). Docs in `workdocs/5-HowToUse.md` and
    `workdocs/4-Description.md`.
- **TICKET-14-12-2026-02 (uion single-key overload)** — first overload widened to
  `UIEventName | (string & {})`; implementation accepts `string`; object overload unchanged; runtime
  unchanged. JSDoc example now shows the object form first. Type test in
  `tests/unit/ui-contracts.test.ts` (compiled by `tests/unit/ui-visibility-typecheck.test.ts` via
  `tests/unit/tsconfig.types.json`) plus runtime metadata test for `ComponentEventNames.Change`.
- **TICKET-17-12-2026-03 (DecafSpinnerOptions)** — `DecafSpinnerOptions` now declares the typed
  overlay fields without an index signature (`message`, `duration`, `showBackdrop`,
  `backdropDismiss`, `translucent`, `animated`, `keyboardClose`, `spinner: string | null`,
  `spinnerColor`, `className`, legacy `cssClass`, `id`, `htmlAttributes`, plus `overlayIndex`
  required by the existing Angular/React loading components so their code keeps compiling).
  `DecafSpinnerEventDetail<T>` exported. `IDecafSpinner.show`/`getOptions` use
  `DecafSpinnerOptions`. Type tests in `tests/unit/ui-contracts.test.ts` (empty, loading, unknown
  key rejected). Compatibility probed against the for-angular `NgxSpinner` and for-react
  `RgxSpinner` signatures (both compile).
- **TICKET-17-12-2026-04 (DecafModalOptions)** — `DecafModalPresentationOptions` and
  `DecafModalOptions<T = DecafComponent<Model>>` (`component?: T | constructor`, `tag?`,
  `componentProps?: Partial<Record<keyof T, unknown>>`, `globals?`, `presentation?`) exported with
  no index signature; `DecafModalEventDetail<T>` with `role?: ActionRole`. Type test covers tag,
  class, instance and unknown-key rejection. Optional `IDecafModal` `any` cleanup was skipped (it
  could force changes in consumers/tests; ticket marks it optional).

### Left open (with note in the artifact)

- **TICKET-17-12-2026-02 (DecafToastOptions)** — landed the non-breaking part:
  - `DecafToastOptions` without index signature, `duration?: number` (default 3000 documented),
    optional `header`, `color`, `duration`, `position` (`DecafToastPosition`), `animated`,
    `className`, `icon`, `layout` (`DecafToastLayout`), `translucent`; unknown keys rejected.
  - `DecafToastButton`, `DecafToastEventDetail<T>`, `ActionRole`, and
    `DecafToastRole = ActionRole | (string & {}) | undefined` exported.
  - `buttons` is not declared on `DecafToastOptions` yet: probing with `tsc` showed
    `buttons?: (DecafToastButton | string)[]` makes `DecafToastOptions` unassignable to the local
    `ToastOptions` in `for-angular`/`for-react` (their `IToastButton` has narrower `color`/`fill`),
    breaking `RgxToast`/`NgxToast implements IDecafToast` and `NgxRenderingEngine.getToast` override
    (TS2416). Note appended to the artifact; ticket stays in `workdocs/ai/artifacts/`.
  - DECISION FLAGGED FOR REVIEW: omitted `buttons` from `DecafToastOptions` vs adding it and breaking
    existing sibling callers — never-restrict rule wins; revisit when consumers adopt
    `DecafToastButton`.

## Documentation (no stale docs)

- `workdocs/4-Description.md`: dynamic visibility conditions, `@showWhen`/`@hiddenWhen`, uion output
  event names, date parsing/translation, `ActionRole`, toast/spinner/modal contracts.
- `workdocs/5-HowToUse.md`: visibility conditions section and precedence; `@uion` object-form
  guidance; input parsing/`formatByType`/`translate` updates; "Overlay service contracts" section.
- `README.md` regenerated with `npx markdown-include ./workdocs/readme-md.json` and committed;
  regeneration produces no further diff.
- Other docs/skills (`workdocs/confluence`, `workdocs/tutorials`, headers/footers) checked: no
  stale mentions of the changed symbols.

## Gates (exact commands and results)

- `npm run lint` -> PASS (0 errors, 0 warnings).
- `npm run build` -> PASS ("Scripts built successfully"; esm, cjs, types, patch).
- `npm run test:all` -> PASS (`Test Suites: 28 passed, 28 total; Tests: 602 passed, 602 total`).
- `npm run test:circular` -> PASS ("no circular dependency was found in your project").
- `TZ=America/Sao_Paulo npx jest tests/unit/ui.utils.test.ts --runInBand` -> PASS (38 tests), proving
  the date-only fix under a negative UTC offset.

## Tokens

- implementer: not available (harness exposes no token counters for this run)

STATUS: DONE
