### Description

The UI Decorators library is an extension of `@decaf-ts/decorator-validation` and `@decaf-ts/db-decorators` that provides a comprehensive framework for automatic model rendering in user interfaces. It enables a declarative approach to UI development by allowing developers to define how their data models should be rendered directly on the model classes and properties.

#### Core Functionality

- **Model Rendering**: Extends the Model class with the ability to render itself as a UI component
- **Flexible Rendering Engine**: Provides an abstract RenderingEngine class that can be implemented for different UI frameworks
- **Validation Integration**: Automatically applies validation rules from `@decaf-ts/decorator-validation` to UI elements
- **CRUD Operation Support**: Controls element visibility and behavior based on the current CRUD operation (Create, Read, Update, Delete)
- **List Rendering**: Special support for rendering collections of models as lists with customizable item templates

#### Class Decorators

- **`@uimodel(tag?, props?)`**: Marks a class as a UI model and specifies how it should be rendered, including the HTML tag to use and additional properties
- **`@renderedBy(engine)`**: Specifies which rendering engine implementation should be used for a particular model
- **`@uilistmodel(tag?, props?)`**: Defines how a model should be rendered when it appears as an item in a list

#### Property Decorators

- **`@uiprop(propName?, stringify?)`**: Maps a model property to a UI component property, optionally with a different name or stringified
- **`@uielement(tag, props?, serialize?)`**: Maps a model property to a specific UI element with custom properties
- **`@uilistprop(propName?, props?)`**: Maps a model property containing a list to a list container component
- **`@hideOn(...operations)`**: Authors per-CRUD-operation visibility metadata that the engine resolves into `props.visibility.hidden`
- **`@hidden()`**: Authors visibility metadata that hides a property in all UI operations; the engine resolves it into `props.visibility.hidden`

#### Rendering Engine

The abstract `RenderingEngine` class provides the foundation for implementing rendering strategies for different UI frameworks:

- **Type Translation**: Converts between model types and HTML input types
- **Validation Handling**: Applies validation rules from the model to UI elements
- **Field Definition Generation**: Converts model metadata into UI field definitions
- **Engine Management**: Registers and retrieves rendering engine implementations
- **Extensibility**: Can be extended to support any UI framework or rendering strategy

#### Visibility Contract (v2)

The rendering engine resolves visibility exactly once per render pass and publishes a single authoritative decision at `props.visibility.hidden`:

- **`props.visibility = { hidden: boolean }` (contract v2)** — the only visibility decision a UI consumer may read. It is resolved from the full render context: CRUD `operation`, `namespace`/`namespaces`, feature flags and `evaluateFlag`. `true` keeps the definition in the render tree but hides it; `false` renders it normally.
- **`props.hidden` (deprecated)** — authored metadata only (`boolean | CrudOperationKeys[] | string | (ctx) => boolean`). The engine leaves the authored value verbatim and never writes a resolved boolean into it; a UI consumer must not branch on this key. Scheduled for removal in contract v3.
- **`props.hideSatisfied` / `FieldDefinition.hideSatisfied` (deprecated)** — a transitional mirror of `!props.visibility.hidden`. It is never an input to an engine decision and is scheduled for removal in contract v3.
- **`FieldDefinition.renderSatisfied === false`** — a distinct outcome from hidden: the definition is omitted entirely (used by `showFor`/`renderIf` show gates), whereas `visibility.hidden === true` keeps the definition in the tree (form participation still follows `includeHidden`).

The contract version (`UI_VISIBILITY_CONTRACT_VERSION`, currently `2`) and the shared fixture hash (`UI_VISIBILITY_CONTRACT_FIXTURE_HASH`) are exported from the package entrypoint. Consumer packages verify the shared `tests/contract/ui-visibility.contract.json` fixture against both values.

#### Integration with Validation

The library seamlessly integrates with the validation system from `@decaf-ts/decorator-validation`, automatically applying validation rules to UI elements:

- Required fields
- Minimum and maximum values
- Minimum and maximum length
- Pattern matching
- Type-specific validation (email, URL, date, password)
- Custom validation rules

This integration ensures that UI components not only display data correctly but also enforce the same validation rules defined in the model.
