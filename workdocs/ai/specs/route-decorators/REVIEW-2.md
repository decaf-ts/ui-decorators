# Review round 2: fix increment

Scope: commit `d6eae77` (DECAF-899 fix review round 1) + `workdocs/ai/specs/route-decorators/FIX-1.md`.
Reviewed against findings 1-3 of `workdocs/ai/specs/route-decorators/REVIEW.md`.

Code index: `CallbackRegistrySource writeRegistry parseValueByType` -> not used: project has no `.codegraph/` index; checked with Read/Grep.

## Gates (at d6eae77, dependencies installed)

- `npm run lint` -> PASS (`eslint .`, 0 errors).
- `npm run test:circular` -> PASS ("no circular dependency was found in your project").
- `npm run build` -> PASS ("Scripts built successfully").
- `npm run test:all` -> PASS (`Test Suites: 26 passed, 26 total; Tests: 584 passed, 584 total`).
- `npx markdown-include ./workdocs/readme-md.json` -> no diff; committed `README.md` matches the `workdocs/` sources.

## Findings from round 1

1. **Resolved** — `tests/unit/ui.utils.test.ts:121-122` now asserts `getUTCFullYear() === 2026` and
   `getUTCMonth() === 11`. `npm run test:all` passes in the host `-03` timezone.
2. **Resolved** — `src/ui/DecafComponent.ts:25-29`: `CallbackRegistrySource` is now
   `CallbackRegistry | ((() => CallbackRegistry) & { update(fn: (value: CallbackRegistry) => CallbackRegistry): void })`;
   the explicit non-callable `{ update }` variant is gone, JSDoc matches the shape, and `writeRegistry`/
   `runRenderHooks` handle both variants. Type probe `/tmp/rv-probe/probe.ts` compiles a signal-like
   (callable + `update`) override. Note: a non-callable object of functions (e.g. `{ update(fn) {} }`) still
   structurally satisfies `Record<string, UIFunctionLike>` = `CallbackRegistry`; that is inherent to the record
   type and the runtime treats it as a record (assigns keys onto it), consistent with the union.
3. **Resolved** — `workdocs/5-HowToUse.md:572` now reads "Each slot decorator records its callback under its
   slot key by delegating to `@uiguard(undefined, true, { slot: fn })`", matching the metadata tests.

Findings 4 and 5 were accepted behavior notes; unchanged.

## Never-restrict check on the increment

- Only new symbols were touched (`CallbackRegistrySource` and the month test); no public symbol used by
  `../for-react/src` or by existing subclasses changed shape. Round-1 probes still compile
  (`DecafComponent<MyModel>` subclass calling `parseHandlers`/`parseEvents`, signal-like override,
  `protected` override).

## Documentation coverage (owner rule: no stale documentation)

- `workdocs/4-Description.md`: bullets, `@uiroutes`/`@uipage`/`@uiguard`/slot decorators, "Route and Guard
  Metadata", "Component Base and Callback Helpers", "Constants and Input Parsing" — content matches the code
  (keys, readers, types, `CallbackRegistrySource` shape, `resolveEvent`/`resolveHandler`/`writeRegistry`/
  `runRenderHooks`, `ActionRoles.close`, `parseValueByType` month/week/time and blank-date throw).
- `workdocs/5-HowToUse.md`: entry-point row, corrected slot-decorator sentence, new "Component base class and
  callback helpers" and "Input value parsing and action roles" sections — accurate and framework-neutral
  (no Angular router, `DcfGuard`, `toAngularRoutes` or `*visibleWhen`).
- `README.md`: regenerated from `workdocs/` sources by `markdown-include`; regeneration produces no diff.
  Note: plan rule 7 says "Never edit `README.md`"; the commit changed it only by regeneration, which is the
  repository's documented flow (AGENTS.md: edit `workdocs/` sources, never the generated README by hand).
- `workdocs/confluence/UI decorators Module.md`, `workdocs/tutorials/*.md`, `workdocs/documentation-status.md`,
  `workdocs/1-Header.md`, `2-Badges.md`, `6-Related.md`, `7-Social.md`, `99-Footer.md`: no mention of the
  changed symbols or stale claims.
- With the installed dependencies, the "stale node_modules" note in `REPORT.md`/`FIX-1.md` is superseded by the
  passing gates above.
- Note: `workdocs/ai/specs/route-decorators/REVIEW.md` (reviewer verdict) was committed in `d6eae77`; harmless.

## Sensitive data

None found in `d6eae77` or in `workdocs/ai/specs/route-decorators/`.

## Tokens

- reviewer: not available (harness exposes no token counters for this run)

VERDICT: APPROVED
