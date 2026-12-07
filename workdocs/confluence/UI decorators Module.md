## Decaf-ts' UI Decorators Module

### Design Specifications

#### UI visibility contract v2 (DECAF-895)

**Decision.** Every rendered definition carries exactly one consumer-facing
visibility decision, `props.visibility.hidden: boolean`. The `RenderingEngine`
resolves it once per render pass from the complete visibility context; UI
consumers read that boolean and never re-evaluate authored metadata.

**Resolution pipeline.**

1. `RenderingEngine.toFieldDefinition` collects legacy decorator gates
   (`@hidden`, `@hideOn`, `@hideFor`, `@showFor`, `@renderIf`) and registered
   visibility gates (namespace and feature-flag gates, including `evaluateFlag`).
2. `resolveTargetVisibility` / `resolveVisibility` evaluate every gate once for
   the active `operation`, `namespaces` and feature-flag context, producing
   `renderSatisfied` (show/render gates) and the internal hide decision. A
   throwing gate predicate resolves to hidden and is never re-thrown to a
   consumer.
3. `resolveAuthoredHidden` translates a deprecated authored `props.hidden`
   value (`boolean`, `CrudOperationKeys[]`, `string`, or mapper function) into a
   boolean once. A throwing mapper resolves to hidden.
4. `resolveVisibilityProps` merges both outcomes into
   `props.visibility = { hidden }` and attaches it to the definition, for both
   root and child definitions. The engine leaves `props.hidden` verbatim.

**Outcomes.**

| Output | Meaning |
| --- | --- |
| `renderSatisfied === false` | Omit the definition entirely (`@showFor`/`@renderIf`). |
| `props.visibility.hidden === true` | Keep the definition in the tree, hidden. Form participation is governed separately by `includeHidden`. |
| `props.visibility.hidden === false` | Render normally. |
| `props.hidden` | Deprecated authored metadata; never a consumer decision; removed in contract v3. |
| `props.hideSatisfied` / `FieldDefinition.hideSatisfied` | Deprecated mirror of `!props.visibility.hidden`; never an engine input; removed in contract v3. |

**Consumer contract.** A UI package (for example `for-angular`) integrates
through the shared fixture `tests/contract/ui-visibility.contract.json` plus the
exported `UI_VISIBILITY_CONTRACT_VERSION` and
`UI_VISIBILITY_CONTRACT_FIXTURE_HASH`. The fixture is the single expected
`{ rendered, hidden }` table per scenario and context; changing it requires
recomputing the hash and bumping the contract version when semantics change.
Producer and consumer contract tests both fail on drift.

**Deprecation path.** 1.4.x emits `visibility` while keeping authored `hidden`
and the mirrored `hideSatisfied`. Contract v3 removes the resolved `hidden` and
`hideSatisfied` from engine output; authored metadata remains available through
the decorators and `Model.uiIsHidden`.

**Sequence.**

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'actorBkg': '#e8f1fb', 'actorBorder': '#5b8dc9', 'activationBkgColor': '#f6e7c8', 'activationBorderColor': '#c9a35b', 'signalColor': '#4a4a4a', 'labelBoxBkgColor': '#eef7ee', 'labelBoxBorderColor': '#7fae7f'}}}%%
sequenceDiagram
    autonumber
    participant C as UI consumer
    participant E as RenderingEngine
    participant S as visibility.ts
    participant D as FieldDefinition

    C->>E: render(model, globalProps)
    activate E
    E->>S: resolveTargetVisibility(target, property, context)
    activate S
    S-->>E: { renderSatisfied, hideSatisfied, visible }
    deactivate S
    E->>S: resolveAuthoredHidden(props.hidden, context)
    activate S
    S-->>E: authoredHidden: boolean
    deactivate S
    E->>S: resolveVisibilityProps(resolution, authoredHidden)
    activate S
    S-->>E: { hidden: boolean }
    deactivate S
    E->>D: emit props.visibility = { hidden } (props.hidden verbatim)
    activate D
    D-->>E: definition
    deactivate D
    E-->>C: FieldDefinition tree
    deactivate E
    C->>D: read props.visibility.hidden
    activate D
    D-->>C: boolean
    deactivate D
```
