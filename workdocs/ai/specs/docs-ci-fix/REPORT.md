# Report: fix CI "Build docs" failure in ui-decorators

**Base commit:** cc2c6d4 (branch DECAF-899_improvements)
**Prompt read from ai-memory page:** `prompts/ui-decorators-docs-ci-fix-s1.md`
(page_id `01a2ccc4-2fb4-7219-814a-583b698539a9`, not truncated).
**Code index:** `DecafToastRole DecafModalOptions CallbackRegistrySource IUiGuardSlots uiCanActivateOf` -> not used: codegraph reports the project is not indexed (no usable `.codegraph/` directory found walking up from the repository); located code with Read/Grep.
**Repository instructions/skills:** `workdocs/ai/project/instructions.md` is absent in this repository and `workdocs/ai/skills` does not exist; no repo-local skill matched. Used the global TypeScript/JSDoc conventions.

## Baseline

`npm run docs` failed (exit non-zero) with jsdoc "Unable to parse a tag's type expression" errors:

- `src/ui/routes/readers.ts`: `@return {IUiGuardSlots["canActivate"]}`,
  `{IUiGuardSlots["canActivateChild"]}`, `{IUiGuardSlots["canMatch"]}`,
  `{IUiGuardSlots["canDeactivate"]}` — catharsis rejects bracket indexing in type expressions.
- `src/ui/DecafComponent.ts`: synthesized `@typedef {CallbackRegistry | ((() => CallbackRegistry) & { ... })} CallbackRegistrySource`.
- `src/ui/types.ts`: synthesized `@typedef {ActionRole | (string & {}) | undefined} DecafToastRole`,
  `@type {T | (new (...args: any[]) => T)}`, `@type {Partial<Record<keyof T, unknown>>}`.

Query hits in `docs/` are gitignored and were not committed.

## What changed

1. `src/ui/routes/readers.ts`: changed the four `@return` tags from bracket indexing
   (`IUiGuardSlots["canActivate"]`, etc.) to valid JSDoc member syntax
   (`IUiGuardSlots.canActivate`, etc.). Comments only; no code change.
2. `src/ui/DecafComponent.ts`: added a non-exported type alias
   `CallbackRegistryGetter = () => CallbackRegistry` and rewrote
   `CallbackRegistrySource` as `CallbackRegistry | CallbackRegistryGetter & { update(...): void }`
   (same TypeScript type: `&` binds tighter than `|`). This makes the
   `better-docs/typescript` converter synthesize `@typedef {CallbackRegistry | CallbackRegistryGetter | object} CallbackRegistrySource`,
   which jsdoc accepts.
3. `src/ui/types.ts`:
   - `DecafToastRole`: comment `@typedef` changed to `{ActionRole | string | undefined}` and the
     type text written as `ActionRole | string & {} | undefined` (same TypeScript type, removes the
     parenthesized intersection the converter emitted verbatim).
   - Added non-exported helper aliases `DecafModalComponentType<T> = new (...args: any[]) => T` and
     `DecafModalComponentProps<T> = Partial<Record<keyof T, unknown>>`, used by
     `DecafModalOptions.component` and `componentProps` (same TypeScript types). The converter now
     emits valid `@type {T | DecafModalComponentType<T>}` and
     `@type {DecafModalComponentProps<T>}` tags.
   No runtime behaviour changed.

## Decisions flagged for review

DECISION FLAGGED FOR REVIEW: used TypeScript-equivalent syntax rewrites (new non-exported helper
type aliases plus removal of redundant parentheses/qualification) for the three declarations whose
doc tags are synthesized by `better-docs/typescript` from the TS AST, instead of comments-only edits.
Reason: `better-docs/typescript/type-converter.js` appends the raw TS type text regardless of the
JSDoc comment; a comment-only fix cannot change those synthesized tags, and jsdoc logs the parse
error even for ignored docs. The TypeScript types and runtime behaviour are unchanged.

## Gates

- `npm run docs` -> exit 0 (`jsdoc ... command exited code : 0`, `Scripts built successfully.`)
- `npm run lint` -> exit 0
- `npm run build` -> exit 0 (`BuildScripts.patchFiles ...` / `Scripts built successfully.`)
- `npm run test:all` -> exit 0 (`Test Suites: 28 passed, 28 total`, `Tests: 602 passed, 602 total`)

## Documented symbols

JSDoc/TSDoc touched: `uiCanActivateOf`, `uiCanActivateChildOf`, `uiCanMatchOf`,
`uiCanDeactivateOf` (`@return` type expressions in `src/ui/routes/readers.ts`);
`DecafToastRole` (`@typedef` in `src/ui/types.ts`); `DecafToastRole` type text;
`DecafModalOptions.component`, `DecafModalOptions.componentProps` and interface-level comments
unchanged except the type text. New non-exported helper aliases have no JSDoc.

## Tokens

- Implementer (Claude Code delegate): not available
