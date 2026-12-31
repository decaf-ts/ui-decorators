# Fix round 1: review changes requested

Base HEAD kept: `aea73e4` (owner merge `DECAF-47_newForAngular` into `DECAF-899_improvements`).
Review read: `workdocs/ai/specs/route-decorators/REVIEW.md`.

## Findings fixed

1. **Timezone-dependent month test** (`tests/unit/ui.utils.test.ts`): asserts on UTC
   (`getUTCFullYear() === 2026`, `getUTCMonth() === 11`) instead of local `getMonth()`.
2. **`CallbackRegistrySource` non-callable shape** (`src/ui/DecafComponent.ts`): narrowed to
   `CallbackRegistry | ((() => CallbackRegistry) & { update(fn: (value: CallbackRegistry) => CallbackRegistry): void })`,
   matching what `writeRegistry` and `runRenderHooks` actually support (a plain record or a callable
   source with `update`). JSDoc updated to match.
3. **Stale doc sentence** (`workdocs/5-HowToUse.md`): dropped "Every callback becomes a one-element
   array"; slot decorators now described as recording the callback under its slot key by delegating
   to `@uiguard(undefined, true, { slot: fn })`.

Findings 4 and 5 (accepted behavior notes) unchanged.

## Documentation audit (owner requirement)

Checked every doc/skill in the repository touched by the change:

- `workdocs/5-HowToUse.md` — updated: entry points row (route/guard decorators, callback helpers);
  existing route/guard section (finding 3); new "Component base class and callback helpers"
  section; new "Input value parsing and action roles" section (`parseValueByType` month/week/time,
  `ActionRoles.close`).
- `workdocs/4-Description.md` — updated: core functionality bullets; `@uiroutes` and `@uipage` /
  `@uiguard` / slot decorators; new "Route and Guard Metadata", "Component Base and Callback
  Helpers", and "Constants and Input Parsing" sections.
- `workdocs/Readme.md` source unchanged (include-only file); README.md
  regenerated with `npx markdown-include ./workdocs/readme-md.json` and committed.
- `workdocs/tutorials/*.md`, `workdocs/1-Header.md`, `2-Badges.md`, `6-Related.md`, `7-Social.md`,
  `99-Footer.md`, `workdocs/confluence/UI decorators Module.md`, `workdocs/ai/claude-session.md` —
  checked, no stale mentions of the changed symbols.
- `workdocs/ai/artifacts/`: checked `BUG-14-12-2026-02-month-week-and-time-html5-input-types-fail-generic-type-validation.md`
  (also requires `Rendering.ts` translate mapping not in this plan, so not resolved) and
  `TICKET-17-12-2026-01-actionroles-add-close.md` (also requests exported `ActionRole` type;
  `close` added here, ticket partly fulfilled) — no repository doc/skill describes them; left
  untouched as historical artifacts.
- No repository-local skills (`workdocs/ai/skills`, `.claude/skills`) exist or mention the changed
  areas.

## Gates (at this fix round, dependencies installed)

- `npm run lint` -> PASS (`eslint .`, 0 errors, 0 warnings).
- `npm run build` -> PASS ("Scripts built successfully"; esm, cjs, types, patch).
- `npm run test:all` -> PASS (`Test Suites: 26 passed, 26 total; Tests: 584 passed, 584 total`).
- `npm run test:circular` -> PASS ("no circular dependency was found in your project").

## Changed files

- `tests/unit/ui.utils.test.ts`
- `src/ui/DecafComponent.ts`
- `workdocs/5-HowToUse.md`
- `workdocs/4-Description.md`
- `README.md` (generated)
- `workdocs/ai/specs/route-decorators/REVIEW.md` (added to spec folder commit)
- `workdocs/ai/specs/route-decorators/FIX-1.md`

## Commit

Local commit `DECAF-899 fix review round 1` on `DECAF-899_improvements`; no push.

## Tokens

- implementer: not available (harness exposes no token counters for this run)

STATUS: DONE
