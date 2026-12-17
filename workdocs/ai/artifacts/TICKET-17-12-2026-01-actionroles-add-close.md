---
author: claude/opus-5.5
session: 78f6eb49-c1d6-4cc3-96ea-9d2c99d63107
date: 2026-12-17
---

# TICKET-17-12-2026-01 - `ActionRoles` lacks `close`, forcing consumers to keep a local copy and a cast

## Context

Found 2026-12-17 in `@decaf-ts/for-angular` while auditing local types against installed `@decaf-ts/ui-decorators` 1.8.0 (`workdocs/ai/reports/lib-types-vs-ui-decorators.md`). The modal confirm/alert flow uses a `close` action role: `presentModalAlert` defaults its dismiss role to `ActionRoles.close`. `@decaf-ts/ui-decorators` has no `close` entry, so `for-angular` keeps a local `ActionRoles` superset and forces `ActionRoles.close as unknown as ActionRole` at `src/lib/components/modal/modal-confirm.component.ts`.

## What exists today

Installed 1.8.0 (`node_modules/@decaf-ts/ui-decorators/lib/types/ui/constants.d.mts:338`) and source (`src/ui/constants.ts:398-408`):

```ts
export const ActionRoles = {
  cancel: "cancel",
  confirm: "confirm",
  submit: "submit",
  clear: "clear",
  back: "back",
  [OperationKeys.CREATE]: OperationKeys.CREATE,
  [OperationKeys.READ]: OperationKeys.READ,
  [OperationKeys.UPDATE]: OperationKeys.UPDATE,
  [OperationKeys.DELETE]: OperationKeys.DELETE,
} as const;
```

There is no derived `ActionRole` type exported by the package either; consumers write `(typeof ActionRoles)[keyof typeof ActionRoles]` themselves (possibly against a different copy of the constant).

## What is missing

1. `close: "close"` in `ActionRoles` (validated as `readonly close: "close"` in the declaration emit).
2. An exported `ActionRole` type derived from the constant, so consumers do not redeclare it:
   `export type ActionRole = (typeof ActionRoles)[keyof typeof ActionRoles];`
3. JSDoc `@property {string} close - Close action.` on the `ActionRoles` block.

## Impact when absent

- `for-angular` keeps a temporary local `ActionRoles` copy (`src/lib/engine/uidecorators/constants.ts`) with a comment saying to import from this package once `close` is published, plus local `ActionRole` types.
- The cast in `for-angular`'s modal confirm flow stays until this lands.

## What is wanted

1. Add `close: "close"` to `ActionRoles` in `src/ui/constants.ts`.
2. Export `ActionRole` (derived from `ActionRoles`) from `src/ui/types.ts` (or beside the constant) and re-export it through the package barrels.
3. Add a type test asserting `"close"` is a valid `ActionRole` and `ActionRoles.close` is `"close"`.
4. Update the constant's JSDoc property list.

## Not in scope

- Renaming or removing existing role entries. Purely additive.

## Suggested fix or starting point

- `src/ui/constants.ts:398-408` (constant) and the type re-export chain (`src/ui/types.ts`, `src/ui/index.ts`).
- Check existing constant/type tests under `src/ui/` for the pattern.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.
