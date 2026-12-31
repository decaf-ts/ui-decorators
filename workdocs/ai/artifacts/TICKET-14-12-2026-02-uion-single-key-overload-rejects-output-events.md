---
author: claude/claude-haiku-5-5
session: unknown
date: 2026-12-14
---

# TICKET-14-12-2026-02 - `uion(event, handler)` single-key overload rejects output events such as `ComponentEventNames.Change`

## Context

Found 2026-12-14 in `@decaf-ts/for-angular` while working TICKET-14-12-2026-11 (switch-driven sibling field visibility). The consumer wanted `@uion(ComponentEventNames.Change, Handler)` on a property. The compiler rejects it, although the runtime writes the same `events` metadata as the object form.

## What exists today

Installed `@decaf-ts/ui-decorators` 1.8.0 declares two `uion` overloads:

- `uion(event: UIEventName, handler: UIEventHandler)`: `node_modules/@decaf-ts/ui-decorators/lib/types/ui/decorators.d.mts:447`
- `uion(events: Record<string, UIEventHandler>)`: `node_modules/@decaf-ts/ui-decorators/lib/types/ui/decorators.d.mts:448`

Source equivalents in this repository:

- Single-key overload: `src/ui/decorators.ts:617-619`
- Object overload: `src/ui/decorators.ts:621-623`
- Implementation: `src/ui/decorators.ts:624-628`

`UIEventName` is `keyof Pick<DecafEventHandler, "render" | "initialize" | "handleClick" | "refresh">`:

- installed: `node_modules/@decaf-ts/ui-decorators/lib/types/ui/types.d.mts:264`
- source: `src/ui/types.ts:211-214`

So the single-key overload accepts lifecycle hooks only.

Output event names live in `ComponentEventNames` (`src/ui/constants.ts:312`). `Change` is `"ChangeEvent"` (`src/ui/constants.ts:317`). It is not part of `UIEventName`.

## Effect

- `@uion(ComponentEventNames.Change, Handler)` fails with TS2345 at compile time.
- The object form `@uion({ [ComponentEventNames.Change]: () => Handler })` compiles and writes the same `events` metadata at runtime.
- `for-angular` dispatches `'ChangeEvent'` and raw `'changeEvent'` handlers, so output events are a real use case, not a typo.

## Owner decision (2026-12-14)

The object form `@uion({ [ComponentEventNames.Change]: () => Handler, ... })` is the intended and canonical usage. `uion` exists to pass several events at once. `for-angular` keeps the object form.

This ticket only asks that the single-key overload not be stricter than the object form.

## What is wanted

1. Widen the first parameter of the single-key overload so it accepts output event names, for example `UIEventName | string`, or a union that includes the `ComponentEventNames` values. Keep the object overload unchanged.
2. Add a type test: `@uion('ChangeEvent', H)` must compile.
3. Update the JSDoc example of `uion` (`src/ui/decorators.ts` around line 610) to show the object form first.

## Not in scope

- Changing runtime behaviour. The runtime already handles both forms.

## Suggested fix or starting point

- Start at `src/ui/decorators.ts:617-628` and `src/ui/types.ts:211-214`.
- Check the type test location used by other decorator type tests in `src/ui/`.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it.
