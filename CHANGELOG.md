# Changelog

All notable changes to `@decaf-ts/ui-decorators` are recorded here. This
package follows semantic versioning.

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
