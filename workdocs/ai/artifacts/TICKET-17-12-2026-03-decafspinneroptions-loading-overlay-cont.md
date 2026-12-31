---
author: claude/opus-5.5
session: 78f6eb49-c1d6-4cc3-96ea-9d2c99d63107
date: 2026-12-17
---

# TICKET-17-12-2026-03 - `DecafSpinnerOptions` has no typed loading-overlay contract and no event detail type

## Context

Found 2026-12-17 in `@decaf-ts/for-angular` while auditing local types against installed `@decaf-ts/ui-decorators` 1.8.0 (`workdocs/ai/reports/lib-types-vs-ui-decorators.md`). The owner decision is that framework-agnostic loading-overlay contracts belong in this package. `for-angular` keeps `ILoadingEventDetail` in `src/lib/shared/types.ts` and its loading overlay component declares all presentation options locally because `DecafSpinnerOptions` is almost empty.

## What exists today

Installed 1.8.0 (`node_modules/@decaf-ts/ui-decorators/lib/types/ui/types.d.mts:290`) and source (`src/ui/types.ts:249-254`):

```ts
export type DecafSpinnerOptions = {
  cssClass?: string;
  duration?: number;
  message?: string;
  [key: string]: any;
};
```

`IDecafSpinner` (`src/ui/interfaces/IDecafSpinner.ts`) types its options and return values as `Record<string, any>`:

- `show(message: string | Record<string, any>, options?: Record<string, any>)`
- `getOptions(options?: Record<string, any>, message?: string): Promise<Record<string, any>>`

There is no event detail type for overlay dismissal.

`for-angular`'s real contract (`src/lib/components/loading/loading.component.ts` inputs and `src/lib/utils/NgxSpinner.ts`):

- options: `message`, `duration` (number, ms; `0` keeps it open), `showBackdrop`, `backdropDismiss`, `translucent`, `animated`, `keyboardClose`, `spinner` (spinner name or `null` to render none), `spinnerColor`, `className` (plus legacy `cssClass` alias), `id`, `htmlAttributes?: Record<string, unknown>`.
- lifecycle event detail (`ILoadingEventDetail<T>`, emitted on willPresent/present/willDismiss/didDismiss): `{ data?: T; role?: string }`.

## What is missing

1. A typed `DecafSpinnerOptions` without the open index signature:

```ts
export type DecafSpinnerOptions = {
  message?: string;
  duration?: number;
  showBackdrop?: boolean;
  backdropDismiss?: boolean;
  translucent?: boolean;
  animated?: boolean;
  keyboardClose?: boolean;
  spinner?: string | null;
  spinnerColor?: string;
  className?: string;
  /** Legacy alias for `className`. */
  cssClass?: string;
  id?: string;
  htmlAttributes?: Record<string, unknown>;
};
```

2. `export interface DecafSpinnerEventDetail<T = unknown> { data?: T; role?: string; }` for overlay lifecycle events.
3. Retype `IDecafSpinner` methods (`show`, `update` if applicable, `getOptions`, `getMessage`) to use `DecafSpinnerOptions` / `Partial<DecafSpinnerOptions>` instead of `Record<string, any>`. Keep `show` accepting `string | DecafSpinnerOptions` so existing callers stay source-compatible. `getOptions` should return `Promise<DecafSpinnerOptions>`.

## Migration notes for consumers

- `for-angular` will import `DecafSpinnerOptions` (already imported from this package twice: `src/lib/shared/types.ts:39`, `src/lib/shared/constants.ts:12`) and replace its local `ILoadingEventDetail` with an alias of `DecafSpinnerEventDetail` once released.
- Keeping `cssClass` optional avoids breaking callers still passing the legacy class field.

## Not in scope

- Changing the runtime of any overlay implementation in consumers.
- Framework-specific options (Ionic props that only exist in Angular). The list above is the framework-neutral set.

## Suggested fix or starting point

- `src/ui/types.ts:249-254` and `src/ui/interfaces/IDecafSpinner.ts`.
- Add a compile-time test that `{}` and `{ message: "Loading", duration: 0, spinner: null }` satisfy `DecafSpinnerOptions` and that an index signature is gone (unknown key rejected).

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.
