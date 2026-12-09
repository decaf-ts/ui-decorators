## Decaf-ts' UI Decorators Module

### Design Specifications

#### UI visibility interface

**Decision.** Every rendered definition carries exactly one consumer-facing
visibility decision, `props.visibility.hidden: boolean`. The `RenderingEngine`
resolves it once per render pass from the complete visibility context; UI
consumers read that boolean and never re-evaluate authored metadata.

**Resolution pipeline.**

1. `RenderingEngine.toFieldDefinition` collects visibility gates
   (`@hidden`, `@hideOn`, `@hideFor`, `@showFor`, `@renderIf` and `visibleIf`).
2. `resolveTargetVisibility` / `resolveVisibility` evaluate every gate once for
   the active `operation`, `namespaces` and feature-flag context, producing
   `renderSatisfied` (show/render gates) and the internal hide decision. A
   throwing gate predicate resolves to hidden and is never re-thrown to a
   consumer.
3. `resolveAuthoredHidden` translates an authored `hidden` input (`boolean`,
   `CrudOperationKeys[]`, `string`, or mapper function) into a boolean once. A
   throwing mapper resolves to hidden.
4. `resolveVisibilityProps` merges both outcomes into
   `props.visibility = { hidden }` and attaches it to the definition, for both
   root and child definitions. The engine strips the authored `hidden` input
   from engine output.

**Outcomes.**

| Output | Meaning |
| --- | --- |
| `renderSatisfied === false` | Omit the definition entirely (`@showFor`/`@renderIf`). |
| `props.visibility.hidden === true` | Keep the definition in the tree, hidden. Form participation is governed separately by `includeHidden`. |
| `props.visibility.hidden === false` | Render normally. |
| `props.hidden` | Authored input only; resolved into `visibility.hidden` and never emitted. |
| `hideSatisfied` | Removed; no props or definition mirror exists. |

**Engine interface.** `ui-decorators` owns the visibility interface: the
decorators, `resolveAuthoredHidden`, `resolveVisibilityProps` and
`ResolvedFieldDefinition`. UI packages (`for-angular`, `for-react`,
`for-react-native`) implement their rendering engines against those types.
There is no contract version or shared fixture.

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
    E->>D: emit props.visibility = { hidden } (authored hidden stripped)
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
