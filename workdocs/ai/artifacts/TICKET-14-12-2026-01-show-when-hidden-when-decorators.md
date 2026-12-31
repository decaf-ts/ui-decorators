---
author: claude/claude-haiku-5-5
session: unknown
date: 2026-12-14
---

# TICKET-14-12-2026-01 - Add `showWhen` / `hiddenWhen` decorators that bind a field's visibility to another field's value

## Context

Found 2026-12-14 in `@decaf-ts/for-angular` (see TICKET-14-12-2026-11 there, `workdocs/ai/artifacts/TICKET-14-12-2026-11-switch-driven-sibling-field-visibility.md`). A model needs a field shown or hidden live, depending on the value of another field of the same model. Typical controlling fields: a switch (a checkbox with `switcher: true`), a checkbox, a select or a radio.

Owner decision: this belongs in `ui-decorators` as decorators. `for-angular` will bind it once `ui-decorators` provides it.

## What exists today

Visibility gates are operation-based or static only:

- `@hideOn`, `@hideFor`, `@showFor`, `@hidden`.
- In 1.5.0 the engine resolves them once, when the definition is built, into `props.visibility.hidden`.
- In 1.5.0 a visibility gate on a property without `@uielement` / `@uichild` throws.
- Nothing declares a dependency on another field's value.

## What is wanted

1. `@showWhen(<condition>)` and `@hiddenWhen(<condition>)` decorators on a property. The condition may:
   - reference another property of the same model, for example `{ field: 'notify', equals: true }`, and/or
   - be a predicate over the model value, `(value) => boolean`.
   The exact shape is to be designed in this ticket. Design it so a single condition object can express both forms without ambiguity.
2. The decorators store metadata that the definition output exposes, for example under `props.visibility`, so a rendering engine can re-evaluate the condition on value changes. `ui-decorators` does NOT evaluate the condition at runtime. It only declares and exposes it.
3. Follow the same rules as the other visibility gates:
   - require `@uielement` / `@uichild` on the property, and throw otherwise, as the existing gates do;
   - combine with `includeHidden` and with the operation gates (`@hideOn`, `@hideFor`, `@showFor`). Define the precedence in the design and document it.
4. Tests and docs:
   - unit tests for the decorator metadata and for the definition output;
   - tests for the throw when no `@uielement` / `@uichild` is present;
   - tests for the combination with `includeHidden` and the operation gates;
   - README / docs entry describing the decorators, the condition shape and the exposed metadata.

## Consumer side (for reference only, not part of this ticket)

`for-angular` will:

- read the metadata in `NgxRenderingEngine`;
- watch the controlling control's `valueChanges`;
- toggle the field's `visibility` (which becomes a `model()`) and disable/enable its control, so a hidden field is neither validated nor submitted.

## Suggested fix or starting point

- Read the existing visibility gates (`@hideOn`, `@hideFor`, `@showFor`, `@hidden`) and their `props.visibility` output in the `ui-decorators` source. Mirror their structure.
- Read the `includeHidden` and `visibility.hidden` handling in the definition builder before designing the precedence.
- Design the condition shape first, then write the decorators, then the tests.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it.
