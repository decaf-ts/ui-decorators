# Review: move the for-angular UI decorators into ui-decorators

Scope reviewed: `git diff a50ab9f..60afda8` (commits `7a63e53`, `b4d4057`, `400eced`, `d913ef7`, `7e2b9ad`, `60afda8`).
Current HEAD is `aea73e4` (owner merged `DECAF-47_newForAngular`); the merge only touches `src/ui/decorators.ts`,
`tests/unit/uilistprop.test.ts` and `workdocs/ai/artifacts/*`, and the failure below exists before the merge.

Code index: `DecafComponent parseEvents parseHandlers writeRegistry resolveEvent parseValueByType` ->
not indexed: codegraph reports no `.codegraph/` index; located code with Read/Grep.

## Gates (run at HEAD aea73e4, dependencies updated: decoration 1.0.1-0, decorator-validation 1.26.3-0, for-testing 1.4.1-0)

- `npm run lint` -> PASS (eslint ., 0 errors).
- `npm run test:circular` -> PASS ("no circular dependency was found").
- `npm run build` -> PASS (esm, cjs, types built; "Scripts built successfully").
- `npm run test:all` -> FAIL: 1 failed test, 25/26 suites, 583/584 tests.
  ```
  FAIL tests/unit/ui.utils.test.ts
  ● UI Utils › parseValueByType › should parse a month value like a date
    Expected: 11
    Received: 10
      at tests/unit/ui.utils.test.ts:122:43
  ```
  Same failure with `TZ=America/Sao_Paulo` (host default, -03) and before the merge on `60afda8`;
  `TZ=UTC` passes. Introduced by this delivery (`b4d4057`), not by the merge.
- `npx jest tests/unit/route-decorators tests/unit/decaf-component.test.ts --runInBand` -> PASS, 3 suites, 30 tests.

## Findings

### Blocker

1. **`tests/unit/ui.utils.test.ts:122` — new month test is timezone-dependent and fails the test gate.**
   The test added in `b4d4057` asserts `(new Date("2026-12")).getMonth() === 11`. `new Date("2026-12")`
   is `2026-12-01T00:00:00Z`; in the host timezone (`-03`, `America/Sao_Paulo`) `getMonth()` returns `10`
   (local date 2026-11-30 21:00). Proof above: `npm run test:all` fails at HEAD, passes with `TZ=UTC`.
   Fix: assert on UTC (`getUTCMonth()`) or on `toISOString()`, independent of host TZ.

### Major

2. **`src/ui/DecafComponent.ts:25-28, 99-109` — `CallbackRegistrySource` declares a non-callable `{ update }` source the runtime never updates.**
   The exported type accepts `{ update(fn: (value: CallbackRegistry) => CallbackRegistry): void }` (an object,
   not a function). `writeRegistry` only takes the `update` path when `typeof registry === "function" && "update" in registry`;
   a non-callable object falls into `Object.assign(registry, resolved)`, writing callback keys onto the source and
   leaving the source's own state untouched. `runRenderHooks` likewise never calls `update` on such a source.
   Probe (`/tmp/rv-probe/run.ts`, importing `src/ui/DecafComponent.ts` via `tsx`):
   ```
   state after writeRegistry: ["keep"]
   source got keys: ["update","marker","render","other"]
   update calls from runRenderHooks: 0
   ```
   The type probe (`/tmp/rv-probe/probe.ts`) shows `const objSource: CallbackRegistrySource = { update(fn){...} }`
   compiles. A consumer that follows the declared contract gets a silent no-op. Fix: narrow the type to
   `(() => CallbackRegistry) & { update(fn: (value: CallbackRegistry) => CallbackRegistry): void }`, or make
   `writeRegistry`/`runRenderHooks` also handle `typeof (registry as { update?: unknown }).update === "function"`.

### Minor (notes)

3. **`workdocs/5-HowToUse.md:572` — "Every callback becomes a one-element array" is not true of this package.**
   The decorators store the callback itself (`uiCanActivateOf` returns the function; `decorators.test.ts`
   asserts `decorations["uicanactivate"] === activateGuard`). The sentence was copied from the for-angular README,
   where the Angular route transformation wraps the guard in an array. Suggest dropping that clause.

4. **`src/ui/DecafComponent.ts:43-69` — `resolveEvent` behavior change for async factories.**
   Before, a factory returning a Promise (not a class) stored the original factory; now it returns an async wrapper
   that awaits the result, instantiates a resolved class (member by key) or invokes a resolved function.
   No caller in `../for-react/src` uses `DecafComponent.parseEvents` (for-react has its own `CallbackRegistry`),
   and the wrapper is identical to the for-angular local copy (flagged owner decision 2026-10-07). Documented in JSDoc.

5. **`src/ui/utils.ts:66-115` — `parseValueByType` behavior change for existing callers.**
   `month` now parses like `date` (`Date` instead of an escaped string) and blank `month` throws
   (`InternalError`) instead of returning `""`; `week`/`time` strings are unchanged (stricter `escapeHtml` now also
   escapes quotes). Required by the plan (local copy wins); `for-react`'s `ValidatorFactory` wraps the call in
   try/catch and treats a blank string as undefined, so it keeps working.

6. **Flagged decisions — accepted.**
   - `CallbackRegistrySource` framework-neutral: accepted at type level, but see finding 2 for the non-callable shape.
   - New `src/ui/routes/` folder: accepted; no name collisions with existing exports (checked).
   - `uicandeactivate` without generic `<T>`: accepted; handler param is the wide `UiGuardHandler`.

## Never-restrict check (existing callers, `../for-react/src`)

- Decoration keys and metadata layout identical: `uiroutes`, `uipage`, `uiguard`, `uicanactivate`,
  `uicanactivatechild`, `uicanmatch`, `uicandeactivate` (constants test + `decorators.test.ts`).
- `DecafComponent` fields widened to `any`; `events`/`handlers` changed `protected` -> `public` with
  `CallbackRegistrySource`; `preview` stays a method. Type probe `/tmp/rv-probe/probe.ts` compiles:
  `DecafComponent<MyModel>` subclass calling `this.parseHandlers(h, this)` / `this.parseEvents(e, this)`,
  subclass overriding `events`/`handlers` with a callable signal-like source, and a subclass overriding them
  as `protected` (`probe2.ts`).
- `parseHandlers`/`parseEvents` drop the `<T extends DecafEventHandler>` generic and take `DecafComponent<Model>`;
  wider than before (any component, not only handler classes).
- `ActionRoles` only adds `close`; no export removed or renamed; `src/ui/index.ts` only adds `export * from "./routes"`.
- `for-react` imports (`UIFunctionLike`, `isClassConstructor`, `parseValueByType`, `DecafComponent`,
  `DecafEventHandler`, `UIKeys`, `FieldProperties`, ...) are unchanged or widened.
- for-angular local helpers (`resolveEvent`, `resolveHandler`, `writeRegistry`, `runRenderHooks`) are line-equivalent
  to the new ones.

## Sensitive data

None found in `a50ab9f..60afda8` or in `workdocs/ai/specs/route-decorators/`.

## Supporting score

code-reviewer scripts: Score 90/100, APPROVE (structural heuristics only; 2 medium "loose type" items for `any`).

## Tokens

- reviewer: not available (harness exposes no token counters for this run)

VERDICT: CHANGES REQUESTED
