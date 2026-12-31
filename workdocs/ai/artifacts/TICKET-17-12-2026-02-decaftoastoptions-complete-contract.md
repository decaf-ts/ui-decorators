---
author: claude/opus-5.5
session: 78f6eb49-c1d6-4cc3-96ea-9d2c99d63107
date: 2026-12-17
---

# TICKET-17-12-2026-02 - `DecafToastOptions` is incomplete and wrongly typed; complete the toast contract

## Context

Found 2026-12-17 in `@decaf-ts/for-angular` while auditing local types against installed `@decaf-ts/ui-decorators` 1.8.0 (`workdocs/ai/reports/lib-types-vs-ui-decorators.md`). The owner decision is that framework-agnostic toast contracts belong in this package, not as local copies in `for-angular`. Today `for-angular` keeps `ToastOptions`, `ToastPosition`, `ToastColor`, `ToastLayout`, `IToastButton`, `IToastEventDetail` in `src/lib/shared/types.ts` because the ui-decorators shape cannot express a real toast.

## What exists today

Installed 1.8.0 (`node_modules/@decaf-ts/ui-decorators/lib/types/ui/types.d.mts:288,301`) and source (`src/ui/types.ts:241,263-269`):

```ts
export type DecafToastRole = "cancel" | string | undefined;

export type DecafToastOptions = {
  message: string;
  duration: 3000;              // literal type, not number
  position: "top" | "bottom" | "middle";
  color?: string;
  [key: string]: any;          // open bag hides every missing field
};
```

Problems:
- `duration: 3000` is a literal type: passing any other duration is a compile error.
- `[key: string]: any` makes every unknown key legal, so the type documents nothing.
- `header`, `animated`, `className`, `buttons`, `icon`, `layout`, `translucent` are unsupported (only pass via the open bag).
- `DecafToastRole = "cancel" | string | undefined` collapses to `string | undefined` (no autocomplete, no tie to `ActionRoles`).
- No button contract and no lifecycle event detail type are exported.

`for-angular`'s real contract (consumer reference, `src/lib/components/toast/toast.component.ts` inputs and `src/lib/utils/NgxToast.ts`):

- message, header, color (semantic palette + arbitrary string), duration (number, ms), position (`top | bottom | middle`), animated (boolean), className, buttons (`DecafToastButton | string` array), icon, layout (`baseline | stacked`), translucent (boolean).
- button fields: `text?`, `icon?`, `handler?: () => boolean | void | Promise<boolean | void>`, `side?: "start" | "end"`, `role?: string`, `htmlAttributes?: Record<string, unknown>`, `color?`, `fill?`, `className?: string | string[]`.
- event detail: `{ data?: T; role?: string }` emitted on willPresent/present/willDismiss/didDismiss.

## What is missing

1. Complete `DecafToastOptions` (replace the open bag):
   - `message: string` (required)
   - `header?: string`
   - `color?: string`
   - `duration?: number` (document the default 3000 ms in JSDoc; do NOT use a literal type)
   - `position?: DecafToastPosition` where `export type DecafToastPosition = "top" | "bottom" | "middle";`
   - `animated?: boolean`
   - `className?: string`
   - `buttons?: (DecafToastButton | string)[]`
   - `icon?: string`
   - `layout?: DecafToastLayout` where `export type DecafToastLayout = "baseline" | "stacked";`
   - `translucent?: boolean`
2. Export `DecafToastButton` with the fields listed above (`color?: string`, `fill?: string` kept framework-neutral; no CSS framework types).
3. Export `DecafToastEventDetail<T = unknown> = { data?: T; role?: string }`.
4. Retype `DecafToastRole` so it keeps autocomplete and accepts custom roles without collapsing to plain `string`:
   `export type DecafToastRole = ActionRole | (string & {}) | undefined;` — requires `ActionRole` from TICKET-17-12-2026-01 (land that first, or gate this item on it).
5. Update `IDecafToast` JSDoc only if the option semantics changed; method signatures stay as they are (`show(message, options?: DecafToastOptions)` accepts partial options from callers, so keep every new field optional except `message`).

## Migration notes for consumers

- `for-angular` will replace its local `ToastOptions`, `ToastPosition`, `ToastColor`, `ToastLayout`, `IToastButton`, `IToastEventDetail` with imports/aliases from this package once released. `for-angular`'s `ToastColor` is `ElementColor | string`; keeping `color?: string` here keeps that assignable.
- Existing callers passing `{ message, duration: 3000, position }` stay valid.

## Suggested fix or starting point

- `src/ui/types.ts:238-269`.
- Add a compile-time test that `{ message: "x" }`, `{ message: "x", duration: 1500 }` and `{ message: "x", duration: 3000 }` all satisfy `DecafToastOptions`, and that an unknown key is rejected (no index signature).
- Follow the JSDoc style of the neighbouring exported types.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.


## Round 2 progress note (2026-12-31)

Landed here:

- `DecafToastOptions` has no open index signature, `duration?: number` (default 3000 documented),
  optional `header`, `color`, `duration`, `position` (`DecafToastPosition`), `animated`,
  `className`, `icon`, `layout` (`DecafToastLayout`), `translucent`; unknown keys are rejected.
- `DecafToastButton`, `DecafToastEventDetail<T>`, `ActionRole` and the retyped
  `DecafToastRole = ActionRole | (string & {}) | undefined` are exported.

Still open (blocked by never-restrict):

- `buttons?: (DecafToastButton | string)[]` on `DecafToastOptions`. Adding it as a declared
  property makes `DecafToastOptions` unassignable to `for-angular` / `for-react`'s local
  `ToastOptions` (`IToastButton[]` with narrower `color`/`fill`), breaking
  `RgxToast`/`NgxToast implements IDecafToast` and `NgxRenderingEngine.getToast` override.
  Verify with `npx tsc` probe: Variant with `buttons` fails TS2416; without it compiles.
  Revisit after those consumers switch to `DecafToastButton` (alias) and drop their local
  `ToastOptions`/`IToastButton`.
