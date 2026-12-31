# Report: move the for-angular UI decorators into ui-decorators

**Base commit:** a50ab9f (branch DECAF-899_improvements)
**Spec commit:** 7a63e53 (plan.md, untouched)
**Code index:** `ActionRoles parseValueByType DecafComponent parseEvents parseHandlers` -> not used: codegraph reports the project is not indexed (no `.codegraph/` index found walking up from the repository); located code with Read/Grep.

## Playbook: feature (prompt file from ai-memory page)

Prompt read from ai-memory page `prompts/ui-decorators-route-decorators-s1.md`
(page_id `01a2cc88-f0cb-76f3-ab9b-25e9871eec3e`, not truncated). Plan read from
`workdocs/ai/specs/route-decorators/plan.md`.

## Baseline

`node_modules` in this checkout is stale against `package.json` / `package-lock.json`:

- installed `@decaf-ts/decorator-validation` is `1.23.3`; the lock expects `1.26.3-0`
  (only the newer version exports `BaseValidator`, used by `src/ui/overrides.ts`).
- installed `@decaf-ts/decoration` is `0.19.3`; the lock expects `1.0.1-0`
  (no `DecoratorCategories` / `Metadata.registerDecorator`, used by `src/overrides/ModelBuilderExtensions.ts`).
- `@decaf-ts/for-testing` is not installed at all.

Consequences before this task's changes (same on base):
`npm run build` fails with 4 pre-existing errors in untouched files
(`src/overrides/ModelBuilderExtensions.ts`, `src/ui/UIValidator.ts`, `src/ui/overrides.ts`);
`npm run test:all` fails 22 of 25 suites on missing `@decaf-ts/for-testing` / missing `BaseValidator`.
Dependency install is forbidden by the task prompt, so the baseline could not be repaired here.

## What changed

1. `ActionRoles` (`src/ui/constants.ts`): added `close: "close"`.
2. `parseValueByType` (`src/ui/utils.ts`): added `HTML5InputTypes.MONTH` beside `DATE` (parses like a date)
   and `WEEK`/`TIME` as strings; kept this package's stricter `escapeHtml` (also escapes quotes).
   Added JSDoc for the function.
3. `DecafComponent` (`src/ui/DecafComponent.ts`): widened the overridable fields to `any`;
   added framework-neutral `CallbackRegistry`, `CallbackRegistrySource`, `resolveEvent` (async factory
   support), `resolveHandler`, `writeRegistry` (plain record or signal-like source),
   `runRenderHooks`; made `events`/`handlers` public as `CallbackRegistrySource`; `parseEvents` /
   `parseHandlers` now use the shared helpers. `preview` stays a method.
4. Route/guard decorators, new folder `src/ui/routes/`:
   - `constants.ts`: `RouteKeys`, `RouteActivationHandlerKeys`, `DEFAULT_INHERIT_KEYS`
   - `decorators.ts`: `uiroutes`, `uipage`, `uiguard`, `uicanactivate`, `uicanactivatechild`,
     `uicanmatch`, `uicandeactivate` (wide `UiGuardHandler`, no Angular types, no `DcfGuard`)
   - `interfaces.ts`: `IUiPageConfig`, `IDcfUiRouteView`, `IUiRoutesMetadata`, `IUiGuardSlots`,
     `IUiPageEntry`
   - `types.ts`: `UiPageProps`, `UiGuardHandler`, `UiGuardInheritance`, `UiGuardMetadata`, `ModelLoader`
   - `readers.ts`: `uiRoutesOf`, `uiRoutePropertiesOf`, `uiRouteDecorationOf`, `uiPageOf`, `uiPagesOf`,
     `uiGuardOf`, `uiCanActivateOf`, `uiCanActivateChildOf`, `uiCanMatchOf`, `uiCanDeactivateOf`.
     Model metadata readers were not duplicated: the package's `Model.uiModelOf`,
     `Model.uiListModelOf`, `Model.uiPropertiesOf`, `Model.uiDecorationOf` statics remain the single
     readers for `@uimodel`/`@uilistmodel`.
   - `index.ts`: barrel; re-exported from `src/ui/index.ts`, so the root package barrel exports it.
5. Tests:
   - `tests/unit/route-decorators/constants.test.ts`
   - `tests/unit/route-decorators/decorators.test.ts` (metadata + readers + Decoration-API extensions)
   - `tests/unit/decaf-component.test.ts` (Angular `signal` replaced by a signal-like fake with `update`)
   - `tests/unit/ui.utils.test.ts`: month/week/time cases for `parseValueByType`.
   Not ported: `decoration-extensions.spec.ts` (Angular engine/routes), the Angular route
   transformation / `provideDecafRoutes` parts of `decorators.spec.ts`, and `ValidatorFactory.spec.ts`
   (Angular engine).
6. Docs: added "Route and guard decorators" section to `workdocs/5-HowToUse.md` (no Angular router,
   `DcfGuard`, `toAngularRoutes` or `*visibleWhen`). `README.md` was not edited.

## Commits

- `7a63e53` DECAF-899 add route decorators move plan
- `b4d4057` DECAF-899 add close action role and month/week/time parsing
- `400eced` DECAF-899 widen DecafComponent and add callback resolution helpers
- `d913ef7` DECAF-899 add framework-neutral route and guard decorators
- `7e2b9ad` DECAF-899 document route and guard decorators
- (this report committed separately, local only; no push)

## Gates (exact commands and results)

- `npm run lint` -> PASS (`eslint .`, 0 errors, 0 warnings).
- `npm run test:circular` -> PASS (`dpdm -T --no-warning --no-tree ./src/index.ts`,
  "no circular dependency was found").
- `npm run build` -> FAIL on baseline environment (not caused by this change):
  ```
  src/overrides/ModelBuilderExtensions.ts (12,10): Module '"@decaf-ts/decoration"' has no exported member 'DecoratorCategories'.
  src/overrides/ModelBuilderExtensions.ts (131,12): Property 'registerDecorator' does not exist on type 'typeof Metadata'.
  src/ui/UIValidator.ts (34,19): This member cannot have an 'override' modifier because it is not declared in the base class 'Validator<ValidatorOptions>'.
  src/ui/overrides.ts (10,10): '"@decaf-ts/decorator-validation"' has no exported member named 'BaseValidator'.
  ```
  No diagnostic points at any file created or changed by this task.
- `npm run test:all` -> FAIL on baseline environment: 22 failed suites (pre-existing missing
  `@decaf-ts/for-testing` / `BaseValidator`), 3 passed suites / 30 passed tests = the three new
  test suites (`constants.test.ts`, `decorators.test.ts`, `decaf-component.test.ts`).
- Extra verification (ad hoc, not a gate; sibling read-only packages mapped for module resolution,
  no files changed by the mapping):
  `npx jest tests/unit/route-decorators tests/unit/decaf-component.test.ts --runInBand --moduleNameMapper <map to ../for-angular/node_modules/@decaf-ts/*/lib/cjs/index.cjs>`
  -> `Test Suites: 3 passed, 3 total; Tests: 30 passed, 30 total`.
- `parseValueByType` / `ActionRoles` direct check via `npx tsx`:
  month `2026-12` -> `Date` (2026-12), formatted month -> `Date`, week `2026-W01` -> string,
  time `10:30"<` -> `10:30&quot;&lt;`, blank month throws `/Failed to parse value/`,
  `ActionRoles.close === "close"`.

## Not verified

- `npm run build` and the full `npm run test:all` baseline could not be made green because the
  installed dependency tree is stale and dependency installs are forbidden for this task.
- `tests/unit/ui.utils.test.ts` cannot execute in this environment (imports the package root, which
  loads `src/ui/overrides.ts` -> missing `BaseValidator`); the new parse cases were verified directly
  with `npx tsx`.
- No release, version bump, push, or `README.md` regeneration was run.

## For-angular mapping

| for-angular file | Maps to here | Must stay in for-angular |
| --- | --- | --- |
| `constants.ts` | `src/ui/routes/constants.ts` (`RouteKeys`, `RouteActivationHandlerKeys`, `DEFAULT_INHERIT_KEYS`); `ActionRoles` from `src/ui/constants.ts` (now includes `close`) | Delete the temporary local `ActionRoles` copy and import `ActionRoles` from `@decaf-ts/ui-decorators`. |
| `utils.ts` | `src/ui/utils.ts` `parseValueByType` (`MONTH`, `WEEK`, `TIME`, stricter `escapeHtml`) | Delete local `utils.ts` and its barrel export; point `ValidatorFactory` back to `@decaf-ts/ui-decorators` `parseValueByType`. |
| `DecafComponent.ts` | `src/ui/DecafComponent.ts` (`CallbackRegistry`, `CallbackRegistrySource`, `resolveEvent`, `resolveHandler`, `writeRegistry`, `runRenderHooks`, widened base class) | Angular-specific subclass/directives, signal-backed registry narrowing (`Signal<CallbackRegistry>`), Angular injection/change detection; adapt `preview` if an Angular subclass needs a property form (base keeps it a method). |
| `decorators.ts` | `src/ui/routes/decorators.ts` (same export names, wide `UiGuardHandler`) | Angular router transformation `toAngularRoutes`, `provideDecafRoutes`, `DcfGuard`, and Angular guard signature narrowing (`CanActivateFn`, `Type<Pick<DcfGuard, ...>>`) in Angular-specific wrappers/types. |
| `readers.ts` | `src/ui/routes/readers.ts` (route readers only) | Keep or replace `uiModelOf`/`uiListModelOf`/`uiPropertiesOf`/`uiDecorationOf` typed wrappers over the package `Model` statics; any Angular-narrowed reader return types (`CanActivateFn`, `DcfGuard` picks) stay there. |
| `interfaces.ts` | `src/ui/routes/interfaces.ts` framework-neutral subset (`IUiPageConfig`, `IDcfUiRouteView`, `IUiRoutesMetadata`, `IUiGuardSlots`, `IUiPageEntry`) | Angular route config interfaces (`IDcfUiRouteConfig`, `IDcfPageView`, `IDcfAngularRouteOptions`), `DcfGuard`/Angular callback narrowing, `ComponentProp<DcfPageComponent>` page typing. |
| `types.ts` | `src/ui/routes/types.ts` (`UiPageProps`, `UiGuardHandler`, `UiGuardInheritance`, `UiGuardMetadata`, `ModelLoader`) | for-angular `ComponentProp<C>` if it keeps its narrowed `UiPageProps`; any Angular-specific aliases. |
| `index.ts` | `src/ui/routes/index.ts` re-exported by `src/ui/index.ts` and the root barrel | Angular barrel narrowing/re-exports can stay thin. |
| `constants.spec.ts`, `DecafComponent.spec.ts`, `decorators.spec.ts` (metadata parts) | `tests/unit/route-decorators/constants.test.ts`, `tests/unit/decaf-component.test.ts`, `tests/unit/route-decorators/decorators.test.ts` | `decoration-extensions.spec.ts`, route transformation tests, `provideDecafRoutes` tests, `ValidatorFactory.spec.ts`. |
| `README.md` | `workdocs/5-HowToUse.md` "Route and guard decorators" | Angular router, `DcfGuard`, `toAngularRoutes`, `*visibleWhen` route examples. |

## Flagged decisions

- DECISION FLAGGED FOR REVIEW: `CallbackRegistrySource` is defined framework-neutrally as
  `CallbackRegistry | (() => CallbackRegistry) | { update(fn): void }` vs importing/narrowing Angular
  `Signal<CallbackRegistry>` — no Angular dependency is allowed here; the structural shape accepts a
  signal and lets for-angular narrow it.
- DECISION FLAGGED FOR REVIEW: new route files live under `src/ui/routes/` vs flat `src/ui/` — the
  names `decorators.ts`, `types.ts`, `interfaces.ts`, `constants.ts` already exist in `src/ui/`, so a
  subfolder avoids collisions and mirrors the local `uidecorators/` layout.
- DECISION FLAGGED FOR REVIEW: `uicandeactivate` has no generic `<T>` parameter here (for-angular
  local has `<T>` for `CanDeactivateFn<T>`) vs keeping an unused generic — its handler parameter is
  the wide `UiGuardHandler`; for-angular narrows later.

## Documented symbols

JSDoc added/updated on: `parseValueByType`; `CallbackRegistry`, `CallbackRegistrySource`,
`resolveEvent`, `resolveHandler`, `writeRegistry`, `runRenderHooks`, `DecafComponent.events`,
`DecafComponent.handlers`, `DecafComponent.parseHandlers`, `DecafComponent.parseEvents`;
`RouteKeys`, `RouteActivationHandlerKeys`, `DEFAULT_INHERIT_KEYS`; `UiPageProps`, `UiGuardHandler`,
`UiGuardInheritance`, `UiGuardMetadata`, `ModelLoader`; `IUiPageConfig`, `IDcfUiRouteView`,
`IUiRoutesMetadata`, `IUiGuardSlots`, `IUiPageEntry`; `uiroutes`, `uipage`, `uiguard`,
`uicanactivate`, `uicanactivatechild`, `uicanmatch`, `uicandeactivate`; `uiRoutesOf`,
`uiRoutePropertiesOf`, `uiRouteDecorationOf`, `uiPageOf`, `uiPagesOf`, `uiGuardOf`,
`uiCanActivateOf`, `uiCanActivateChildOf`, `uiCanMatchOf`, `uiCanDeactivateOf`.
Existing docs of untouched symbols were preserved. `ActionRoles` kept its existing doc (only `close` added).

## Tokens

- implementer: not available (harness exposes no token counters for this run)

STATUS: BLOCKED - gate: `npm run build` and the 22 pre-existing suites of `npm run test:all` fail on the stale `node_modules` (missing `@decaf-ts/for-testing`; installed `@decaf-ts/decorator-validation` 1.23.3 lacks `BaseValidator`; installed `@decaf-ts/decoration` 0.19.3 lacks `DecoratorCategories`) and dependency installs are forbidden by the task prompt. All implementation slices, tests, docs and commits are complete; `npm run lint` and `npm run test:circular` pass, and the 3 new suites (30 tests) pass.
