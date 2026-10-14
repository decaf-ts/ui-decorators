---
author: claude/sonnet-5.5
session: 019gU7beaPL21K2vpAUm7LzS
date: 2026-10-14
resolved_by: "claude/sonnet-5.5"
resolved_session: "019gU7beaPL21K2vpAUm7LzS"
resolved_at: "2026-10-13"
resolution: "fixed"
resolution_note: "shorthand implemented by a delegated run (gpt-6-luna), reviewed; unit suite 185 passing"
---

# TICKET-14-10-2026-01 — uilistprop accepts a function as a value parser shorthand

## Goal of the resolving session
Add a shorthand so a list/table property can declare its value-formatting function directly, without the object wrapper, and record it exactly like the object form.

## Context
Found on 2026-10-14 while investigating, in the for-angular port repository (saaskit/angular, branch refs1_renderOnce), how a list row can decorate a property with a value-formatting function. The list/table row definition is a mapper built from the UILISTPROP metadata.

## What is missing
- `uilistprop(propName, props)` in `src/ui/decorators.ts` (function `uilistprop`, lines ~438-452) types `props` as `Record<string, any>` and stores `{ name: propName || propertyKey, props: props || {} }`.
- Passing a function as the second argument therefore stores the function itself as `props`. It is silently ignored later.
- `src/ui/Rendering.ts` (case `UIKeys.UILISTPROP`, lines ~469-491) only promotes `props` to the mapper when `typeof props === "object" && UIKeys.SEQUENCE in props`.
- `uitablecol(sequence, valueParserFn)` (`src/ui/decorators.ts` ~686-702) writes the same metadata key as `{ name: propertyKey, props: { sequence, valueParserFn } }`.
- There is no shorthand. A value parser must be written as `uilistprop('info', { valueParserFn: fn })`.

## Wanted
- Shorthand `uilistprop('info', async (instance, propName, value) => ...)` recorded exactly like `uilistprop('info', { valueParserFn: fn })`, i.e. metadata `{ name: 'info', props: { valueParserFn: fn } }`.
- Object form and `uitablecol` stay unchanged.
- `src/ui/Rendering.ts` is NOT part of this ticket. With the shorthand the mapper entry stays the property-key string and `valueParserFn` lands in the flat item props. This is characterized by a test as the current behavior.
- Promoting `valueParserFn` into the mapper entry is a separate follow-up, decided by the consumer.

## State and where to start
- An implementation was written and reviewed in a throwaway worktree. It is NOT applied in this repository yet.
- Change: `uilistprop` type widened to `Record<string, any> | UIFunctionLike`; a function is normalized to `{ valueParserFn: fn }`; JSDoc example added.
- New test file `tests/unit/uilistprop.test.ts` with 7 tests: shorthand by reference, shorthand without a name, object form unchanged, `uitablecol` unchanged, no leakage between properties, `toFieldDefinition` mapper regression, characterization of the current shorthand rendering.
- Results in the throwaway worktree: unit suite 178 to 185 passing; eslint and prettier clean; `tsc --noEmit` shows two pre-existing TS5053 config errors (sourceMap vs inlineSourceMap), unchanged by the change.
- Start by re-reading `src/ui/decorators.ts` and `src/ui/Rendering.ts` at the cited lines, then re-apply the change and re-run the gates above.

## Acceptance
- Shorthand records `{ name, props: { valueParserFn } }` by reference (verified with `toEqual` plus reference check on the function).
- Object form and `uitablecol` produce byte-identical metadata to before.
- Unit suite green; eslint and prettier clean; no new TS errors.

**The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it.**
