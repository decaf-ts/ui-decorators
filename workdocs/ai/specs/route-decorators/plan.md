# Plan: move the for-angular UI decorators into ui-decorators

Branch: `DECAF-899_improvements`. Source (read-only): `../for-angular/src/lib/engine/uidecorators/`.
for-angular is **not** changed here; it adopts this work only after the owner releases ui-decorators.

## Rules

- **Widen here, narrow there.** Types in ui-decorators are wide (`any` or generics); for-angular narrows
  them later. No Angular import or dependency in ui-decorators.
- **Never restrict.** `for-react` consumes this package and must keep compiling unchanged. No narrowed
  type, no removed or renamed export, no method turned into a property (`preview` stays a method), no
  changed behavior for existing callers. Check `../for-react/src` (read-only) for every touched symbol.
- The for-angular copy is the newest version: where the two differ, its behavior wins, unless that
  would break an existing caller here. In that case keep the current behavior and report it.
- Keep the decoration keys and metadata layout identical (`uiroutes`, `uipage`, `uiguard`,
  `uicanactivate`, `uicanactivatechild`, `uicanmatch`, `uicandeactivate`): the Sentry integration
  extends them.

## Work

1. `ActionRoles`: add `close`.
2. `parseValueByType`: add the cases the local copy has and this one lacks (`MONTH`, `WEEK`, `TIME`).
   Keep this package's stricter `escapeHtml`.
3. `DecafComponent`: widen the fields a subclass may override (with signals in Angular) to `any`;
   merge the local behavior: `resolveEvent` (async factory), `resolveHandler`, `writeRegistry`,
   `runRenderHooks`, `CallbackRegistry` types. Framework-neutral.
4. Route and guard decorators: `decorators.ts`, route constants (`RouteKeys`,
   `RouteActivationHandlerKeys`, `DEFAULT_INHERIT_KEYS`), `readers.ts`, and the framework-neutral part
   of `interfaces.ts` and `types.ts` (no `@angular/*`, no `DcfGuard`, no component types: use wide
   types or generics that for-angular can narrow). Same export names. Reuse an existing reader or
   `Model` static instead of duplicating it.
5. Export everything from the package barrel.
6. Tests: port the local specs for the moved code to this package's test runner. Do not port
   `decoration-extensions.spec.ts` (Angular engine and routes).
7. Docs: add the decorators to `workdocs/5-HowToUse.md` from the local `README.md`, without the
   Angular router, `DcfGuard`, `toAngularRoutes` and `*visibleWhen` parts. Never edit `README.md`.

## Done when

- `npm run lint`, `npm run build`, `npm run test:all` and `npm run test:circular` pass.
- The report lists, for for-angular: what each local file maps to here, and what must stay there.
- No push, no release, no version change, no install.
