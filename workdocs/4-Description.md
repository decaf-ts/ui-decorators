### Description

The UI Decorators library is an extension of `@decaf-ts/decorator-validation` and `@decaf-ts/db-decorators` that provides a comprehensive framework for automatic model rendering in user interfaces. It enables a declarative approach to UI development by allowing developers to define how their data models should be rendered directly on the model classes and properties.

#### Core Functionality

- **Model Rendering**: Extends the Model class with the ability to render itself as a UI component
- **Dynamic Visibility Conditions**: `@showWhen` / `@hiddenWhen` declare value-driven visibility conditions exposed on engine output for host engines to re-evaluate
- **Flexible Rendering Engine**: Provides an abstract RenderingEngine class that can be implemented for different UI frameworks
- **Validation Integration**: Automatically applies validation rules from `@decaf-ts/decorator-validation` to UI elements
- **CRUD Operation Support**: Controls element visibility and behavior based on the current CRUD operation (Create, Read, Update, Delete)
- **List Rendering**: Special support for rendering collections of models as lists with customizable item templates
- **Route and Guard Decorators**: Framework-agnostic route declarations (`@uiroutes`, `@uipage`, `@uiguard` and the guard slot decorators) with typed metadata readers for host router integrations
- **Component Base and Callback Helpers**: `DecafComponent` base class plus shared event/handler resolution helpers (`resolveEvent`, `resolveHandler`, `writeRegistry`, `runRenderHooks`)

#### Entry Points

Importing `@decaf-ts/ui-decorators` restores the static import-time contract:
it loads `./overrides` and the model/UI override modules, which attach
`Model.prototype.render`, restore the `Model` UI static readers
(`Model.uiPropertiesOf`, `Model.uiHiddenOn`, ...), apply the validator
translation override on `BaseValidator.prototype`, and register the UI
`ModelBuilder` helpers in the shared `Metadata`
`DecoratorCategories.MODEL_BUILDER` category. It also registers the package
version with `Metadata.registerLibrary`. No separate setup step is required;
the root and static override entries are declared in `package.json#sideEffects`.

`@decaf-ts/ui-decorators` is the main framework-neutral entry point. It also
publishes two flat subpaths:

- **`@decaf-ts/ui-decorators/user-requests`** — the framework-agnostic User Request Resolution Engine: `@userRequest(reference)`, the static `UserRequestHandler` dispatch (`getHandler`, `getMetadata`, `handle`), `RenderingFacade`, `UserRequest`, and `CancelledError`. No Angular or DOM imports.
- **`@decaf-ts/ui-decorators/plugin`** — the DOM-free plugin API: `definePlugin`, `defineBundle`, contribution decorators (`@panel`, `@page`, `@flow`, `@theme`, `@locale`, `@generator`), manifest parsing (`parsePluginManifest`), plugin errors, and the UI event decorators.

Graph decorators and graph metadata moved to `@decaf-ts/as-graph/shared`; this
package keeps the UI-model decorators (`@uimodel`, `@uielement`, `@hidden`) used
by graph node classes.

#### Class Decorators

- **`@uimodel(tag?, props?)`**: Marks a class as a UI model and specifies how it should be rendered, including the tag to use (defaults to the class name) and additional properties
- **`@renderedBy(engine)`**: Specifies which rendering engine implementation should be used for a particular model
- **`@uilistmodel(tag?, props?)`**: Defines how a model should be rendered when it appears as an item in a list
- **`@uihandlers(props?)`**: Attaches class-level event handlers / renderer callbacks to the model
- **`@uilayout(tag, colsMode?, rows?, props?)`**: Creates a layout container model with grid/flex configuration (applies `@uimodel` with layout metadata)
- **`@uisteppedmodel(tag, pages?, paginated?, props?)`**: Creates a multi-page/stepped form model with optional pagination metadata (applies `@uimodel`)
- **`@dashcomponent(tag?, dash?, props?)`**: Marks a model as a dashboard-selectable component and registers it in the dashboard registry (exported from the root)
- **`@uiroutes(props?)`**: Marks a class as a route table and records `{ name, props }` under `ui.uiroutes`

#### Property Decorators

- **`@uiprop(propName?, stringify?)`**: Maps a model property to a UI component property, optionally with a different name or stringified
- **`@uielement(tag, props?, serialize?)`**: Maps a model property to a specific UI element with custom properties
- **`@uichild(clazz, tag, props?, isArray?, serialize?)`**: Maps a nested model property to a child model component with an optional tag override
- **`@uilistprop(propName?, props?)`**: Maps a model property containing a list to a list container component
- **`@uitablecol(sequence?, valueParserFn?)`**: Marks a list property as a table column and optionally formats cell values
- **`@uilayoutprop(col, row?)`**: Places a property in a layout grid cell
- **`@uipageprop(page?)`**: Assigns a property to a one-based page in a stepped form
- **`@uiorder(order?)`**: Orders rendered fields (number or `UIKeys.FIRST` / `UIKeys.LAST`)
- **`@hideOn(...operations)`**: Authors per-CRUD-operation visibility metadata that the engine resolves into `props.visibility.hidden`
- **`@hidden()`**: Authors visibility metadata that hides a property in all UI operations; the engine resolves it into `props.visibility.hidden`
- **`@hideFor(...namespaces)` / `@showFor(...namespaces)` / `@renderIf(...namespaces)`**: Namespace-based hide/show gates
- **`@visibleIf(predicate, options?)`**: Custom visibility gate evaluated with the render context (`operation`, `namespace`/`namespaces`, `globalProps`, `evaluateFlag`)
- **`@showWhen(condition)` / `@hiddenWhen(condition)`**: Declare dynamic visibility conditions driven by another field's value or a predicate; the condition is exposed at `props.visibility.when` and not evaluated by this package
- **`@uion(event, handler)` / `@uion(events)`**, **`@uionclick(handler)`**, **`@uionrender(handler)`**: Lifecycle/interaction event bindings on rendered fields; the single-key overload accepts lifecycle and output event names such as `ComponentEventNames.Change`
- **`@uipage(config)`**: Declares a routed page on a class field under `ui.properties.<prop>.uipage`
- **`@uiguard(config?, inheritKeys?, handler?)`**: Records route access keys, inheritance policy and optional guard callbacks under `ui.properties.<prop>.uiguard`
- **`@uicanactivate(fn)` / `@uicanactivatechild(fn)` / `@uicanmatch(fn)` / `@uicandeactivate(fn)`**: Record one guard callback or guard class per route slot

#### Route and Guard Metadata

Route metadata keys and readers are framework-neutral and exported from the package root:

- **`RouteKeys`**: `REFLECT`, `ROUTES` (`uiroutes`), `PAGE` (`uipage`), `GUARD` (`uiguard`)
- **`RouteActivationHandlerKeys`**: `canActivate`, `canActivateChild`, `canMatch`, `canDeactivate` slot keys
- **`DEFAULT_INHERIT_KEYS`**: default parent route keys inherited by child routes
- **Readers**: `uiRoutesOf`, `uiRoutePropertiesOf`, `uiRouteDecorationOf`, `uiPageOf`, `uiPagesOf`, `uiGuardOf`, `uiCanActivateOf`, `uiCanActivateChildOf`, `uiCanMatchOf`, `uiCanDeactivateOf`
- **Types**: `IUiPageConfig`, `IDcfUiRouteView`, `IUiRoutesMetadata`, `IUiGuardSlots`, `IUiPageEntry`, `UiPageProps`, `UiGuardHandler`, `UiGuardInheritance`, `UiGuardMetadata`, `ModelLoader`

#### Component Base and Callback Helpers

`DecafComponent` is the abstract base class for Decaf UI components. Its overridable fields are typed `any` so host
framework subclasses (for example Angular directives backed by signals) can override them; `events` and `handlers` are
public `CallbackRegistrySource` registries (a plain `CallbackRegistry` record or a callable source with `update`).
`preview` remains a method. Shared helpers exported beside the class:

- **`resolveEvent(key, fn)`**: invokes an event factory once; a class result resolves the member named like the key, an async factory resolves when awaited, otherwise the original function is kept
- **`resolveHandler(key, fn)`**: instantiates a handler class and returns its member named like the key, falling back to `handle`; plain functions pass through
- **`writeRegistry(registry, resolved)`**: merges callbacks into a plain record or a callable source through `update`
- **`runRenderHooks(instance, name, value)`**: runs the `render` hooks of `handlers` then `events`

#### Constants and Input Parsing

- **`ActionRoles`**: canonical action role identifiers; includes `close` alongside `cancel`, `confirm`, `submit`, `clear`, `back` and the CRUD operation keys
- **`parseValueByType(type, value, fieldProps)`**: number parsing, `date` and `month` as `Date` (honoring `fieldProps.format`), date-only `yyyy-MM-dd` strings parsed as local midnight so they never shift a day, `week` and `time` as escaped strings, arrays joined, objects JSON-stringified, strings HTML-escaped with the five-character `escapeHtml`
- **`formatByType(type, value, format?)`**: formats `date` values with `formatDate`; strings are parsed as local dates through the same date-only-safe parser, while `Date` and number inputs keep `new Date(value)`
- **`RenderingEngine.translate`**: model-to-view maps model types to HTML input types; view-to-model maps `month` to `date`, `week` and `time` to `string`, `date`/`datetime-local` to `date`, `number` to `number`, `checkbox` to `boolean`, and text-like inputs to `string`

#### Dynamic Visibility Conditions

`@showWhen(condition)` and `@hiddenWhen(condition)` declare a condition on a property
(`ui.properties.<prop>.show-when` / `.hidden-when`) and the engine exposes it at
`props.visibility.when` (`{ show?: condition, hidden?: condition }`). This package does not evaluate
the condition; a rendering engine re-evaluates it on value changes.

Condition shape (`UIVisibilityCondition<T>`):

- `{ field, equals?, notEquals?, predicate? }` — `equals`/`notEquals` compare the controlling
  property's value; `predicate` receives the controlling field's value when `field` is set;
- `{ predicate }` (no `field`) — predicate over the model value.

Every declared criterion is ANDed; at least one of `equals`, `notEquals` or `predicate` is required.
The property needs `@uielement` or `@uichild` (render throws otherwise, like the other gates).
Precedence: static operation gates and authored `hidden` remain authoritative in
`props.visibility.hidden`; a dynamic condition can only hide further and never un-hides a field
hidden by operation/authored gates. `includeHidden` keeps its meaning (hidden fields remain in form
participation) and is unaffected.

#### Overlay and Service Contracts

- **`ActionRoles` / `ActionRole`**: canonical action roles (`cancel`, `confirm`, `submit`, `clear`, `close`, `back`, CRUD keys) and the `ActionRole` union derived from them.
- **`DecafToastOptions`, `DecafToastButton`, `DecafToastEventDetail`, `DecafToastRole`, `DecafToastPosition`, `DecafToastLayout`**: framework-neutral toast contract; `duration` is a number in milliseconds (default 3000), every field except `message` is optional, and unknown keys are rejected. `DecafToastButton` describes action buttons; `buttons` is not yet declared on `DecafToastOptions` to keep existing consumers assignable.
- **`DecafSpinnerOptions`, `DecafSpinnerEventDetail`**: framework-neutral loading-overlay contract (`message`, `duration`, backdrop/translucency/animation flags, `spinner` name or `null`, colors, `className`/legacy `cssClass`, `id`, `htmlAttributes`, `overlayIndex`), with no open index signature. `IDecafSpinner.show` and `getOptions` use `DecafSpinnerOptions`.
- **`DecafModalOptions`, `DecafModalPresentationOptions`, `DecafModalEventDetail`**: modal creation from a component class/instance or a `tag`, per-component `componentProps`, `globals` and a neutral presentation subset; dismiss events carry `data` and an `ActionRole` role.

#### Rendering Engine

The abstract `RenderingEngine` class provides the foundation for implementing rendering strategies for different UI frameworks:

- **Type Translation**: Converts between model types and HTML input types
- **Validation Handling**: Applies validation rules from the model to UI elements
- **Field Definition Generation**: Converts model metadata into UI field definitions
- **Engine Management**: Registers and retrieves rendering engine implementations
- **Extensibility**: Can be extended to support any UI framework or rendering strategy

#### Visibility Interface

The rendering engine resolves visibility exactly once per render pass and publishes a single authoritative decision at `props.visibility.hidden`:

- **`props.visibility = { hidden: boolean }`** — the only visibility decision a UI consumer may read. It is resolved from the full render context: CRUD `operation`, `namespace`/`namespaces`, feature flags and `evaluateFlag`. `true` keeps the definition in the render tree but hides it; `false` renders it normally. It is present on the root and on every child.
- **`props.hidden` (authored input only)** — `boolean | CrudOperationKeys[] | string | (ctx) => boolean`, resolved once into `visibility.hidden` and stripped from engine output. It is not part of the emitted contract.
- **`hideSatisfied`** — removed. Neither `props` nor `FieldDefinition` exposes a mirror.
- **`FieldDefinition.renderSatisfied === false`** — a distinct outcome from hidden: the definition is omitted entirely (used by `showFor`/`renderIf` show gates), whereas `visibility.hidden === true` keeps the definition in the tree (form participation still follows `includeHidden`).

`ui-decorators` owns this interface: the decorators, `resolveAuthoredHidden`,
`resolveVisibilityProps` and `ResolvedFieldDefinition`. Rendering engines
(`for-angular`, `for-react`, `for-react-native`) implement it against those
types; there is no contract version or shared fixture.

- **`Model.uiHiddenOn(model, prop, op?)`** — static helper to query authored hidden visibility for a model property. Without `op` it returns the `CrudOperationKeys[]` hidden by the declared metadata (or `false`); with `op` it reports whether that property is hidden for the operation. `uiHiddenOn` is an alias over the canonical `Model.uiIsHiddenOn(model, prop, op?)` implementation.

#### Integration with Validation

The library seamlessly integrates with the validation system from `@decaf-ts/decorator-validation`, automatically applying validation rules to UI elements:

- Validator messages respect a translation service: setting `BaseValidator.translateService` (or `UIValidator.translateService`, which delegates to the same service) routes message formatting through `translateService.translate`, falling back to the original decorated-validation formatting when no service is configured. Reset the static after tests using `BaseValidator.translateService = undefined` / `UIValidator.translateService = undefined`.

- Required fields
- Minimum and maximum values
- Minimum and maximum length
- Pattern matching
- Type-specific validation (email, URL, date, password)
- Custom validation rules

This integration ensures that UI components not only display data correctly but also enforce the same validation rules defined in the model.
