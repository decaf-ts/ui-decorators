# Changelog

All notable changes to `@decaf-ts/ui-decorators` are recorded here. This
package follows semantic versioning.

## Unreleased

### UI visibility interface

`ui-decorators` now owns one tight visibility interface; rendering engines
implement it against these types. There is no contract version, shared fixture
or `contract:check` gate.

Output contract:

- `props.visibility.hidden: boolean` is the only visibility decision a
  consumer may read, on the root and on every child.
- Authored `hidden` (`boolean | CrudOperationKeys[] | string | mapper`) is an
  input. The engine resolves it once and strips it from engine output.
- `hideSatisfied` (`props.hideSatisfied` and `FieldDefinition.hideSatisfied`) is
  removed.
- `ResolvedFieldDefinition.children` is `ResolvedFieldDefinition<T>[]`, so the
  contract is recursive at the type level as well.

Authoring:

- Decorator metadata and mechanics are unchanged:
  - `@hideOn` / `@hidden` author `UIKeys.HIDDEN` (the operations array) plus a
    hide gate; the definition stays in the tree with
    `props.visibility.hidden === true`.
  - `@hideFor` authors `UIKeys.HIDE_FOR` plus a hide gate.
  - `@showFor` authors `UIKeys.SHOW_FOR` plus a show gate.
  - `@renderIf` is the `@showFor` alias: it authors `UIKeys.SHOW_FOR` (not
    `UIKeys.RENDER_IF`) and a show gate; a denied namespace sets
    `renderSatisfied === false`, so the definition is omitted, not merely
    hidden.
  `getDecoratorVisibilityGates` and `hasHiddenMetadata` read this metadata and
  feed `resolveTargetVisibility` alongside registered gates.
- The visibility-gate UI-definition requirement now accepts `@uichild` as well
  as `@uielement` (any single UI definition on the gated property).
- `Model.uiIsHidden` / `Model.uiIsHiddenOn` are unchanged and still read both
  authored decorator metadata and registered gates.

Removed:

- `UI_VISIBILITY_CONTRACT_VERSION`, `UI_VISIBILITY_CONTRACT_FIXTURE_PATH`,
  `UI_VISIBILITY_CONTRACT_FIXTURE_HASH` and `src/ui/visibility-contract.ts`.
- `tests/contract/`, the fixture-driven `ui-visibility-contract` test, the
  `test:contract` / `contract:check` npm scripts, `scripts/check-ui-visibility-contract.mjs`
  and the `visibility-contract` workflow (including the `contract-gate` job in
  `publish-on-release.yaml`).

## 1.4.0 — UI visibility contract v2 (DECAF-895)

**Contract version:** `UI_VISIBILITY_CONTRACT_VERSION = 2`

The rendering engine now emits a single, authoritative visibility decision at
`props.visibility.hidden`. The value is resolved exactly once per render pass
from the full visibility context (operation, namespace(s), feature flags and
`evaluateFlag`) and is always a boolean on engine output, for both root and
child definitions.

Consumer-visible keys:

- **`props.visibility` (new, contract v2)** — `{ hidden: boolean }`. This is the
  only visibility decision a UI consumer may read. `visibility.hidden === true`
  keeps the definition in the render tree but hides it (form participation still
  follows `includeHidden`).
- **`props.hidden` (deprecated)** — authored metadata only. The engine leaves the
  authored value (`boolean | CrudOperationKeys[] | string | (ctx) => boolean`)
  verbatim and never writes a resolved boolean into it. Scheduled for removal in
  contract v3.
- **`props.hideSatisfied` / `FieldDefinition.hideSatisfied` (deprecated)** —
  transitional mirror of `!props.visibility.hidden`. Never an input to an engine
  decision. Scheduled for removal in contract v3.

Semantics preserved:

- `renderSatisfied === false` still means "omit the definition"; it is distinct
  from `visibility.hidden === true`, which keeps the definition.
- Authored `hidden` values, including mapper functions, are resolved once by the
  engine. Consumers never re-invoke a mapper and never need a `try/catch`; a
  throwing mapper resolves to hidden.
- `propsMapperFn.hidden` is normalized at the component boundary into the same
  single boolean before consumers see it.

Shared contract fixture:

- `tests/contract/ui-visibility.contract.json` is the shared scenario/context
  table for ui-decorators and for-angular. Its SHA-256 hash and the contract
  version are exported from
  `UI_VISIBILITY_CONTRACT_VERSION` / `UI_VISIBILITY_CONTRACT_FIXTURE_HASH`.
  Changing the fixture without updating the hash (and bumping the contract
  version when semantics change) is a contract test failure in both packages.

Release/contract guardrail (SAA-3062):

- The package ships `tests/contract/ui-visibility.contract.json` (contract v2)
  so consumers can verify `UI_VISIBILITY_CONTRACT_FIXTURE_HASH` from a registry
  install, not only from the umbrella workspace.
- `visibility-contract.yaml` gates every PR and publish on the fixture hash,
  `UI_VISIBILITY_CONTRACT_VERSION`, and the contract-v2 resolution API. In
  release mode it also requires the consumer's declared range to accept this
  package version.
- **Consumer coupling:** `@decaf-ts/for-angular@1.2.0` declares
  `@decaf-ts/ui-decorators: ^1.4.0` and cross-references contract v2. A contract
  bump without the matching for-angular range update fails both packages'
  gates, and for-angular cannot publish until its packed compat matrix runs
  against this build.

Deprecation path:

- **1.4.x** — emit `visibility`; keep authored `hidden` and mirrored
  `hideSatisfied`. Consumers migrate to `props.visibility.hidden`.
- **Next major (contract v3)** — remove the resolved `hidden` and
  `hideSatisfied` from engine output; authored metadata stays available through
  decorators and `Model.uiIsHidden`.
