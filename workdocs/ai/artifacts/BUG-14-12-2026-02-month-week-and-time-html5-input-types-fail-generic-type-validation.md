---
author: claude/claude-code
session: c31ee946 implementer (BUG-14-12-2026-06 task)
date: 2026-12-14
---

# `month`, `week` and `time` HTML5 input types fail the generic TYPE validation in `@decaf-ts/for-angular`

## Found while

Resolving `BUG-14-12-2026-05` and `BUG-14-12-2026-06` in `@decaf-ts/for-angular`
(`workdocs/ai/artifacts/` in that repository). Both bugs were worked around locally with a temporary
copy of `parseValueByType` and a `translate` override in `NgxRenderingEngine`; the owner layer of
the mapping is this package.

## Symptom

Fields with HTML5 input type `month`, `week` or `time` fail the generic `TYPE` validator for
valid values in `@decaf-ts/for-angular`:

```ts
ValidatorFactory.spawn(field({ type: 'month' }), ValidationKeys.TYPE)(new FormControl('2026-12'));
// returns { type: true }
ValidatorFactory.spawn(field({ type: 'week' }), ValidationKeys.TYPE)(new FormControl('2026-W50'));
// returns { type: true }
ValidatorFactory.spawn(field({ type: 'time' }), ValidationKeys.TYPE)(new FormControl('10:30'));
// returns { type: true }
```

## Cause

`@decaf-ts/for-angular` validates a field by parsing the control value with `parseValueByType(type,
value, fieldProps)` and comparing its runtime type against the expected type from
`RenderingEngine.translate(type, false)` (`toView = false`). The two sides disagree for these
three types:

- `month`: `parseValueByType` (`src/ui/utils.ts:51-106`) has no `MONTH` case and falls through to
  the default branch, returning a `string`; `translate` (`src/ui/Rendering.ts:121-156`) has no
  `MONTH` case in its `toView = false` branch, returning `'month'` unchanged. No parsed value can
  match the type name `'month'`.
- `week`: same double gap — no `WEEK` case in either function, so the parsed value is a `string`
  while `translate` returns `'week'`.
- `time`: `parseValueByType` has no `TIME` case (parsed value stays a `string`), while
  `translate` maps `HTML5InputTypes.TIME` to `date` (`src/ui/Rendering.ts:154-155`). The generic
  `TypeValidator` expects a `Date` and rejects every string.

Other unmapped `HTML5InputTypes` members (`range`, `file`, ...) share the raw `translate`
fall-through, though no failure was reproduced for them there.

## Suggested fix

In `@decaf-ts/ui-decorators`:

- `src/ui/utils.ts`, `parseValueByType`: add `case HTML5InputTypes.MONTH:` beside
  `case HTML5InputTypes.DATE:` so a valid `YYYY-MM` parses like a date (a `Date`), and add
  `case HTML5InputTypes.WEEK:` / `case HTML5InputTypes.TIME:` that parse as strings.
- `src/ui/Rendering.ts`, `RenderingEngine.translate` (`toView = false` branch): map `MONTH` to
  `ReservedModels.DATE.name.toLowerCase()` (`'date'`), and map `WEEK` and `TIME` to
  `ReservedModels.STRING.name.toLowerCase()` (`'string'`). Note `TIME` currently maps to `'date'`
  at `src/ui/Rendering.ts:154-155` and must change to `'string'` to agree with the parser.
- Add specs over the parser/translate pair for `month`, `week` and `time`.

Consumer-side local workaround in `@decaf-ts/for-angular` (temporary, to be deleted once this
package ships the mapping):

- `src/lib/engine/uidecorators/utils.ts`: local `parseValueByType` copy with `MONTH` in the date
  branch and `WEEK`/`TIME` treated as strings.
- `src/lib/engine/NgxRenderingEngine.ts`: `translate` override mapping `month` -> `date` and
  `week`/`time` -> `string` on `toView = false`.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.
