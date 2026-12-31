---
author: claude/opus-5.5
session: 78f6eb49-c1d6-4cc3-96ea-9d2c99d63107
date: 2026-12-17
---

# TICKET-17-12-2026-04 - `DecafModalOptions` has a broken type and no usable modal invocation contract

## Context

Found 2026-12-17 in `@decaf-ts/for-angular` while auditing local types against installed `@decaf-ts/ui-decorators` 1.8.0 (`workdocs/ai/reports/lib-types-vs-ui-decorators.md`). The owner decision is that the framework-agnostic modal contract belongs in this package. Today `for-angular` uses Ionic `ModalOptions` directly in `getNgxModalComponent(props, modalProps, injector)` / `getNgxModalCrudComponent(...)` (`src/lib/components/modal/modal.component.ts`), keeps `DefaultModalOptions` local (`src/lib/shared/constants.ts`), and has no shared modal option/event-detail contract. `DecafModalOptions` cannot fill that role.

## What exists today

Installed 1.8.0 (`node_modules/@decaf-ts/ui-decorators/lib/types/ui/types.d.mts:296`) and source (`src/ui/types.ts:256-261`):

```ts
export interface DecafModalOptions<T extends DecafComponent<Model>> {
  component: T;
  componentProps?: Partial<keyof DecafComponent<Model>> &
    Record<string, unknown>;
  [key: string]: unknown;
}
```

Problems:

- `component: T` requires a component *instance*; callers create a modal from a component class or a registered `tag`, so the type cannot describe the real call.
- `T` has no default; every mention must supply a `DecafComponent<Model>` subtype.
- `Partial<keyof DecafComponent<Model>> & Record<string, unknown>` is a meaningless intersection: `keyof` produces string literals intersected with an open record, so `componentProps` is effectively `Record<string, unknown>`.
- `[key: string]: unknown` hides every missing field.
- No presentation-options subset, no dismiss event detail type.
- `IDecafModal` (`src/ui/interfaces/IDecafModal.ts`) is a component interface (`extends DecafComponent<Model>`) with UI-specific fields (`borders`, `iconColor`, `headerBackground`, `inlineContent`, `headerTransparent`, ...) and `any` in several members; it is not the creation-options contract either.

## What is missing

1. A fixed `DecafModalOptions` that describes creating a modal from a component class/instance or a registered tag, framework-neutrally:

```ts
export interface DecafModalPresentationOptions {
  showBackdrop?: boolean;
  backdropDismiss?: boolean;
  animated?: boolean;
  canDismiss?: boolean;
  focusTrap?: boolean;
  keyboardClose?: boolean;
  className?: string;
}

export interface DecafModalOptions<T extends DecafComponent<Model> = DecafComponent<Model>> {
  component?: T | (new (...args: any[]) => T);
  tag?: string;
  componentProps?: Partial<Record<keyof T, unknown>>;
  globals?: Record<string, unknown>;
  presentation?: DecafModalPresentationOptions;
}
```

(Field names may be adjusted to match the existing rendering-engine terminology; the acceptance criteria are: no open index signature; `component` accepts class, instance or a `tag`; per-component props typed as `Partial<Record<keyof T, unknown>>`; a neutral presentation-option subset with no Ionic/Angular types.)

2. `export interface DecafModalEventDetail<T = unknown> { data?: T; role?: ActionRole; }` using `ActionRole` from TICKET-17-12-2026-01, for confirm/cancel/close dismiss roles.
3. Optional cleanup: remove `any` from `IDecafModal` members (`modal?`, `willDismissEvent`, `handleEvent`, `handleWillDismiss`, `create`, `confirm`) and reference `DecafModalEventDetail` where appropriate — only if it does not force consumer changes.

## Migration notes for consumers

- `for-angular` will map `DecafModalPresentationOptions` onto Ionic `ModalOptions` inside its modal helpers and keep `DefaultModalOptions` local (defaults are presentation choices, not a shared contract).
- Ionic-specific props (`headerTransparent`, `headerBackground`, `showHeader`, `showCloseButton`, `fullscreen`, `expandable`, `lightBox`, `inlineContent`) stay in `for-angular`'s component and are not part of this shared type.

## Suggested fix or starting point

- `src/ui/types.ts:256-261` and `src/ui/interfaces/IDecafModal.ts`.
- Add a compile-time test that `DecafModalOptions` accepts `{ tag: "my-modal", componentProps: {}, presentation: { backdropDismiss: false } }`, `{ component: SomeComponent, componentProps: { title: "x" } }` and rejects unknown top-level keys (no index signature).

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.
