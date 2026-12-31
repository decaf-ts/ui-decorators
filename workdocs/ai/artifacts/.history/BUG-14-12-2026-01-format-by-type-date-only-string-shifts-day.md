---
author: claude/claude-haiku-5-5
session: unknown
date: 2026-12-14
---

# BUG-14-12-2026-01 - `formatByType` shifts a date-only string one day back in negative-UTC-offset time zones

## Context

Found 2026-12-14 while working on `@decaf-ts/for-angular` TICKET-14-12-2026-08 (`workdocs/ai/artifacts/TICKET-14-12-2026-08-model-form-date-field-cannot-be-seeded.md` in that repository). A model-driven form was seeded through the model constructor with a `yyyy-MM-dd` date string, and the form showed the previous day. The for-angular planner traced the shift to this function, which runs before for-angular's own `NgxFormService.fromProps`.

Owner decision (2026-12-14): fix it here in `ui-decorators`, not with a workaround in for-angular.

## Symptom

A date-only string such as `"2026-12-07"` formatted through `formatByType(UIKeys.DATE, value)` returns `"2026-12-06"` on a machine in a UTC-3 time zone. A `Date` instance or a number with the same calendar day formats correctly. Only date-only strings shift.

## Evidence

Source (`src/ui/utils.ts`, lines 38-49):

- `src/ui/utils.ts:46`: `return formatDate(new Date(value), format);`
- The branch is `if (type === UIKeys.DATE)` at `src/ui/utils.ts:43`, with the empty-value guard at line 44.

The built copy in for-angular, `node_modules/@decaf-ts/ui-decorators/lib/esm/ui/utils.js` lines 27-35, has the same logic: `formatDate(new Date(value), format)`.

Cause:

- `new Date('2026-12-07')` parses a date-only ISO string as midnight UTC.
- `formatDate` then reads the instant with local getters, so in UTC-3 the local time is 21:00 on `2026-12-06`, and the output is `2026-12-06`.
- A real `Date` (for example one produced by an `@date` setter) is not re-parsed as a date-only string, so it formats correctly.

Same pattern in the sibling function `parseValueByType` (`src/ui/utils.ts`, `DATE` branch at lines 74-87): the no-format path uses `new Date(value)` at line 83, and the `else` at line 84 repeats it. The branch with `format` set uses `parseDate(format, value)` at line 82, which is the correct pattern.

## How to reproduce

Run the formatting under a negative-offset time zone:

```
TZ=America/Sao_Paulo  # formatByType(UIKeys.DATE, "2026-12-07") -> "2026-12-06" (expected "2026-12-07")
```

The same call with `new Date(2026, 11, 7)` (local midnight) returns `"2026-12-07"`.

## Suggested fix

- In `formatByType`, when `value` is a string, parse it as a local date, using `parseDate` with the model's or field's format, or the HTML5 date format for a `yyyy-MM-dd` string, instead of `new Date(value)`. Keep `Date` and number inputs as they are today.
- Check `parseValueByType`'s `DATE` branch at lines 83-84 for the same `new Date(string)` pattern, and fix it the same way.
- Prefer the single root fix in the shared helper, so every caller that routes through it is fixed.
- Add specs that run under a negative-offset time zone (for example `TZ=America/Sao_Paulo`) and cover: a date-only string, a `Date`, a number, and an empty value. Find the existing utils spec location in this repository before adding a new file.

## Notes

- I read `formatDate` only as described in the finding (local getters). Its source in `@decaf-ts/decorator-validation` was not opened while writing this report; confirm it before finalizing the fix.

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.
