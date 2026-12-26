![Banner](./workdocs/assets/decaf-logo.svg)

## User Interface Decorators

A TypeScript library that provides a declarative approach to UI rendering through model decorators. It extends the functionality of `@decaf-ts/decorator-validation` by adding UI rendering capabilities to models, allowing them to be automatically rendered as UI components with proper validation and styling.

The library offers a flexible rendering engine architecture that can be extended to support different UI frameworks (React, Angular, HTML5, etc.) while maintaining a consistent model-driven approach to UI development. It bridges the gap between data models and their visual representation, enabling developers to define UI behavior directly on their domain models.

> See [CHANGELOG.md](./CHANGELOG.md) for release history and [workdocs/reports/DEPENDENCIES.md](./workdocs/reports/DEPENDENCIES.md) for the current dependency set.


![Licence](https://img.shields.io/github/license/decaf-ts/ui-decorators.svg?style=plastic)
![GitHub language count](https://img.shields.io/github/languages/count/decaf-ts/ui-decorators?style=plastic)
![GitHub top language](https://img.shields.io/github/languages/top/decaf-ts/ui-decorators?style=plastic)

[![Build & Test](https://github.com/decaf-ts/ui-decorators/actions/workflows/jest-coverage.yaml/badge.svg?event=pull_request)](https://github.com/decaf-ts/ui-decorators/actions/workflows/jest-coverage.yaml)
[![CodeQL](https://github.com/decaf-ts/ui-decorators/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/decaf-ts/ui-decorators/actions/workflows/codeql-analysis.yml)[![Snyk Analysis](https://github.com/decaf-ts/ui-decorators/actions/workflows/snyk-analysis.yaml/badge.svg)](https://github.com/decaf-ts/ui-decorators/actions/workflows/snyk-analysis.yaml)
[![Release](https://github.com/decaf-ts/ui-decorators/actions/workflows/release-on-merge-pr.yml/badge.svg?event=pull_request)](https://github.com/decaf-ts/ui-decorators/actions/workflows/release-on-merge-pr.yml)

![Open Issues](https://img.shields.io/github/issues/decaf-ts/ui-decorators.svg)
![Closed Issues](https://img.shields.io/github/issues-closed/decaf-ts/ui-decorators.svg)
![Pull Requests](https://img.shields.io/github/issues-pr-closed/decaf-ts/ui-decorators.svg)
![Maintained](https://img.shields.io/badge/Maintained%3F-yes-green.svg)

![Forks](https://img.shields.io/github/forks/decaf-ts/ui-decorators.svg)
![Stars](https://img.shields.io/github/stars/decaf-ts/ui-decorators.svg)
![Watchers](https://img.shields.io/github/watchers/decaf-ts/ui-decorators.svg)

![Node Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fui-decorators%2Fmaster%2Fpackage.json&label=Node&query=$.engines.node&colorB=blue)
![NPM Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fui-decorators%2Fmaster%2Fpackage.json&label=NPM&query=$.engines.npm&colorB=purple)

Documentation available [here](https://decaf-ts.github.io/ui-decorators/)

### Description

The UI Decorators library is an extension of `@decaf-ts/decorator-validation` and `@decaf-ts/db-decorators` that provides a comprehensive framework for automatic model rendering in user interfaces. It enables a declarative approach to UI development by allowing developers to define how their data models should be rendered directly on the model classes and properties.

#### Core Functionality

- **Model Rendering**: Extends the Model class with the ability to render itself as a UI component
- **Flexible Rendering Engine**: Provides an abstract RenderingEngine class that can be implemented for different UI frameworks
- **Validation Integration**: Automatically applies validation rules from `@decaf-ts/decorator-validation` to UI elements
- **CRUD Operation Support**: Controls element visibility and behavior based on the current CRUD operation (Create, Read, Update, Delete)
- **List Rendering**: Special support for rendering collections of models as lists with customizable item templates

#### Entry Points

The package is side-effect free on import (`sideEffects: false`) and exposes
`installUiDecorators()` / `uninstallUiDecorators()` from the root entrypoint.
Decorator factories install the runtime pack idempotently; the free `render`
function and UI introspection helpers (`uiPropertiesOf`, `uiHiddenOn`, ...) are
available without installation. The cross-package migration notes live at
`workdocs/migrations/SAA-5410-explicit-install-facades.md` in the workspace root.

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
- **`@uion(event, handler)` / `@uion(events)`**, **`@uionclick(handler)`**, **`@uionrender(handler)`**: Lifecycle/interaction event bindings on rendered fields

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


### How to Use

- [Initial Setup](./workdocs/tutorials/For%20Developers.md#_initial-setup_)
- [Installation](./workdocs/tutorials/For%20Developers.md#installation)

## Entry points

| Import | Contents |
| --- | --- |
| `@decaf-ts/ui-decorators` | Model/UI decorators, `RenderingEngine`, visibility helpers, rendering-target interfaces, `DecafComponent`, dashboard `@dashcomponent` |
| `@decaf-ts/ui-decorators/user-requests` | Framework-agnostic User Request Resolution Engine (`@userRequest`, `UserRequestHandler`, `RenderingFacade`, `CancelledError`) |
| `@decaf-ts/ui-decorators/plugin` | DOM-free plugin API (`definePlugin`, `defineBundle`, `@panel`, `@page`, `@flow`, `@theme`, `@locale`, `@generator`, `parsePluginManifest`) |

Graph decorators and graph metadata no longer live here; import them from
`@decaf-ts/as-graph/shared`. `@decaf-ts/ui-decorators` keeps the UI-model
decorators (`@uimodel`, `@uielement`, `@hidden`) that node classes still use.

## Runtime installation and introspection

The package is side-effect free on import and no longer registers its library
version or patches `Model`/`BaseValidator`/`ModelBuilder` as a side effect.
Use the idempotent facade and free introspection helpers:

```typescript
import {
  installUiDecorators,
  uninstallUiDecorators,
  render,
  renderedByOf,
  uiPropertiesOf,
  uiDecorationOf,
  uiModelOf,
  uiElementOf,
  uiListModelOf,
  uiHandlersFor,
  uiLayoutOf,
  uiIsHidden,
  uiIsHiddenOn,
  uiHiddenOn,
  uiTypeOf,
  uiListItems,
} from "@decaf-ts/ui-decorators";

installUiDecorators(); // installs Model.prototype.render, UI statics, validator translation, builder helpers
const definition = render(user, { operation: "create" });
const uiProps = uiPropertiesOf(user);

uninstallUiDecorators();
```

UI model/element/field decorator factories call `installUiDecorators()`
automatically. `render(model, ...)` works without installation but still
requires a registered `RenderingEngine`. The formerly side-effectful
`model/overrides` module now only imports the type augmentation `./model`; the
runtime helpers are installed by `installUiDecorators()`.
`package.json#sideEffects` is `false`.

## Basic Usage

### Creating a UI Model

Decorate a `@model()` class with `@uimodel()` to make it renderable, and
decorate fields with `@uielement()` (or `@uiprop()`/`@uichild()`) to describe
how they render. Validation decorators from `@decaf-ts/decorator-validation`
are folded into the rendered field definitions automatically.

```typescript
import {
  Model,
  ModelArg,
  model,
  required,
  minlength,
  maxlength,
  email,
} from "@decaf-ts/decorator-validation";
import { uimodel, uielement } from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form")
export class UserProfile extends Model {
  @required()
  @minlength(3)
  @maxlength(50)
  @uielement("ngx-decaf-crud-field", {
    type: "text",
    label: "user.name.label",
    placeholder: "user.name.placeholder",
  })
  name!: string;

  @required()
  @email()
  @uielement("ngx-decaf-crud-field", {
    type: "email",
    label: "user.email.label",
    placeholder: "user.email.placeholder",
  })
  email!: string;

  constructor(arg?: ModelArg<UserProfile>) {
    super(arg);
  }
}

const user = new UserProfile();
user.name = "John Doe";
user.email = "john@example.com";
```

`@uimodel(tag?, props?)` and `@uielement(tag, props?, serialize?)` accept any
tag understood by the rendering engine. The tags above are the registered
for-angular component selectors; a framework-neutral or custom engine may use
different tags. Prefer an explicit tag: omitting it falls back to the class
name.

### Rendering a model

`Model.prototype.render(...)` is installed by `installUiDecorators()` (also
called by the UI decorator factories) and delegates to the active
`RenderingEngine`. The free `render(model, ...)` function is available without
installation. A rendering engine **must be registered first** (for example by
importing `@decaf-ts/for-angular` or by constructing your own engine subclass).
Without one, `render()` throws.

```typescript
import { RenderingEngine, render } from "@decaf-ts/ui-decorators";
// Importing a framework integration (e.g. @decaf-ts/for-angular) registers
// the "angular" engine flavour.
const definition = RenderingEngine.get("angular").render(user, {
  operation: "create",
});

// Free function (no install needed):
const renderedUI = render(user, { operation: "create" });

// Or route through the model itself once installUiDecorators() ran:
const viaModel = user.render({ operation: "create" });
```

### Customizing UI Model Rendering

Pass a root tag and container props to `@uimodel`:

```typescript
import { Model, ModelArg, model } from "@decaf-ts/decorator-validation";
import { uimodel, uielement } from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form", { class: "user-card", role: "region" })
export class UserCard extends Model {
  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.name.label" })
  name!: string;

  @uielement("ngx-decaf-crud-field", { type: "textarea", label: "user.bio.label" })
  bio!: string;

  constructor(arg?: ModelArg<UserCard>) {
    super(arg);
  }
}
```

### Specifying a Rendering Engine

`@renderedBy(engine)` pins a model to a specific engine flavour. The flavour
must match the `super(flavour)` argument of a registered engine.

```typescript
import { Model, ModelArg, model } from "@decaf-ts/decorator-validation";
import { uimodel, renderedBy, uielement } from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form")
@renderedBy("angular")
export class ReactComponent extends Model {
  @uielement("ngx-decaf-crud-field", { type: "text", label: "title.label" })
  title!: string;

  constructor(arg?: ModelArg<ReactComponent>) {
    super(arg);
  }
}
```

### Mapping Properties to UI Elements

`@uielement(tag, props?, serialize?)` maps a property to a UI element. The
decorator adds `name: propertyKey` automatically. It also accepts props as its
first argument as a compatibility convenience, but always prefer an explicit
tag.

```typescript
import {
  Model,
  ModelArg,
  model,
  required,
  minlength,
  pattern,
} from "@decaf-ts/decorator-validation";
import { uimodel, uielement } from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form")
export class LoginForm extends Model {
  @required()
  @minlength(3)
  @uielement("ngx-decaf-crud-field", {
    type: "text",
    placeholder: "login.username.placeholder",
    label: "login.username.label",
  })
  username!: string;

  @required()
  @minlength(8)
  @pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).*$/)
  @uielement("ngx-decaf-crud-field", {
    type: "password",
    placeholder: "login.password.placeholder",
    label: "login.password.label",
  })
  password!: string;

  constructor(arg?: ModelArg<LoginForm>) {
    super(arg);
  }
}
```

### Mapping Properties to Component Properties

`@uiprop(propName?, stringify?)` records per-property metadata for the parent
rendering definition. The engine stores each entry in the field definition's
`item` map (keyed by the model property; the entry carries `prop`, `stringify`
and any child-tag metadata) rather than merging the property into the root
`props` object. Renderers that consume `item` (for example list item mappers)
use `item[key].prop` as the target prop name; the core engines in this package
store the `stringify` flag but do not apply `JSON.stringify` themselves, so a
consumer that needs JSON must serialize or honor the flag explicitly.

```typescript
import { Model, ModelArg, model } from "@decaf-ts/decorator-validation";
import { uimodel, uiprop } from "@decaf-ts/ui-decorators";

@model()
@uimodel("user-profile-component")
export class UserProfileProps extends Model {
  @uiprop() // recorded as item.fullName (prop: 'fullName')
  fullName!: string;

  @uiprop("userEmail") // recorded as item.email (prop: 'userEmail')
  email!: string;

  @uiprop("userData", true) // recorded as item.userData (prop, stringify: true)
  userData!: Record<string, any>;

  constructor(arg?: ModelArg<UserProfileProps>) {
    super(arg);
  }
}
```

### Controlling Property Visibility

Visibility is authored with decorators or an authored `props.hidden` value and
resolved by the rendering engine once per render pass:

- `@hideOn(...operations)` hides for specific CRUD operations.
- `@hidden()` hides in all CRUD operations.
- `@hideFor(...namespaces)` hides for the listed namespaces.
- `@showFor(...namespaces)` / `@renderIf(...namespaces)` render only for the
  listed namespaces (when the gate fails, the field is omitted).
- `@visibleIf(predicate, { id?, kind? })` registers a custom show/hide gate
  evaluated with the render context (`operation`, `namespace`/`namespaces`,
  `globalProps`, `evaluateFlag`).

```typescript
import { Model, ModelArg, model } from "@decaf-ts/decorator-validation";
import {
  uimodel,
  uielement,
  hideOn,
  hidden,
  hideFor,
  showFor,
  renderIf,
  visibleIf,
} from "@decaf-ts/ui-decorators";
import { OperationKeys } from "@decaf-ts/db-decorators";

@model()
@uimodel("ngx-decaf-crud-form")
export class User extends Model {
  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.username.label" })
  username!: string;

  @uielement("ngx-decaf-crud-field", { type: "password", label: "user.password.label" })
  @hideOn(OperationKeys.READ) // hidden during READ operations
  password!: string;

  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.internalId.label" })
  @hidden() // hidden in every operation
  internalId!: string;

  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.betaNotes.label" })
  @hideFor("tenant:beta") // hidden for this namespace
  betaOnlyNotes!: string;

  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.alphaNotes.label" })
  @showFor("tenant:alpha") // only shown for this namespace
  alphaOnlyNotes!: string;

  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.alphaCopy.label" })
  @renderIf("tenant:alpha") // alias of showFor
  alphaOnlyNotesCopy!: string;

  @uielement("ngx-decaf-crud-field", { type: "text", label: "user.feature.label" })
  @visibleIf(({ globalProps }) => Boolean(globalProps?.showFeature), {
    id: "feature-toggle",
    kind: "show",
  })
  featureField!: string;

  constructor(arg?: ModelArg<User>) {
    super(arg);
  }
}
```

Pass the active namespace through `globalProps.namespace` or
`globalProps.namespaces` (and the CRUD operation through
`globalProps.operation`) when rendering.

The decorators only author visibility metadata. The rendering engine resolves
it once per render pass and publishes the result at `props.visibility.hidden`.
When you render a field definition -- for example inside a custom rendering
engine subclass -- read that key. `toFieldDefinition` is `protected`, so call it
from a subclass method (or use `RenderingEngine.render(model, ...args)` to get
your engine's full render output):

```typescript
class InspectableEngine extends MyEngine {
  inspect(model: MyModel, globalProps: Record<string, unknown> = {}) {
    const fieldDef = this.toFieldDefinition(model, globalProps);
    return fieldDef.props.visibility.hidden; // authoritative boolean
  }
}
```

The engine output contract is:

- `props.hidden` is an authored input only (`boolean | CrudOperationKeys[] | string | (ctx) => boolean`). The engine resolves it once into `visibility.hidden` and strips it from engine output; a consumer never sees it.
- `hideSatisfied` is gone. There is no mirror on `props` or on `FieldDefinition`.
- `fieldDef.renderSatisfied === false` is a different outcome: the definition was omitted. `visibility.hidden === true` keeps the definition in the tree.
- `includeHidden: true` (on a field or parent subtree) opts a hidden field back into form participation; the field stays visually hidden.

The contract is recursive. Engines return `ResolvedFieldDefinition`, whose
`children` are themselves `ResolvedFieldDefinition`s, so the same rule applies
at every depth:

```typescript
class VisibilityProbe extends MyEngine {
  probe(model: MyModel, globalProps: Record<string, unknown> = {}) {
    const fieldDef = this.toFieldDefinition(model, globalProps);
    const rootHidden: boolean = fieldDef.props.visibility.hidden;
    const childHidden = (fieldDef.children ?? []).map(
      (child) => child.props.visibility.hidden, // boolean at any depth
    );
    return { rootHidden, childHidden };
  }
}
```

`FieldDefinition` remains the loose authored shape; only
`ResolvedFieldDefinition` guarantees `props.visibility.hidden`.

There is no contract version and no shared fixture: `ui-decorators` owns the
visibility interface (the decorators, `resolveAuthoredHidden`,
`resolveVisibilityProps` and `ResolvedFieldDefinition`) and every rendering
engine implements it against those types.

### Rendering Lists of Models

Use `@uilistmodel()` on the item class, `@uilistprop()` on the collection
property, and `@list(ItemClass)` from `@decaf-ts/decorator-validation` to
declare the collection type.

```typescript
import { Model, ModelArg, model, list } from "@decaf-ts/decorator-validation";
import {
  uimodel,
  uilistmodel,
  uilistprop,
  uielement,
} from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form")
@uilistmodel("ngx-decaf-list-item", { class: "todo-item" })
export class TodoItem extends Model {
  @uielement("ngx-decaf-crud-field", { type: "text", label: "todo.text.label" })
  text!: string;

  @uielement("ngx-decaf-crud-field", { type: "checkbox", label: "todo.completed.label" })
  completed!: boolean;

  constructor(arg?: ModelArg<TodoItem>) {
    super(arg);
  }
}

@model()
@uimodel("ngx-decaf-crud-form", { class: "todo-app" })
export class TodoList extends Model {
  @uielement("ngx-decaf-crud-field", { type: "text", label: "todo.title.label" })
  title: string = "My Todo List";

  @list(TodoItem)
  @uilistprop("items", { class: "todo-items-container" })
  items!: TodoItem[];

  constructor(arg?: ModelArg<TodoList>) {
    super(arg);
  }
}

const todoList = new TodoList();
const first = new TodoItem();
first.text = "Learn TypeScript";
first.completed = true;
const second = new TodoItem();
second.text = "Build a UI with decorators";
second.completed = false;
todoList.items = [first, second];
```

### Layouts, stepped forms, ordering, and table columns

```typescript
import { Model, ModelArg, model, required } from "@decaf-ts/decorator-validation";
import {
  uisteppedmodel,
  uielement,
  uipageprop,
  uilayout,
  uilayoutprop,
  uiorder,
  uitablecol,
} from "@decaf-ts/ui-decorators";

// Stepped form: @uisteppedmodel applies @uimodel with page metadata.
@model()
@uisteppedmodel("ngx-decaf-crud-form", 2, true)
export class RegistrationWizard extends Model {
  @required()
  @uipageprop(1)
  @uielement("ngx-decaf-crud-field", { type: "text", label: "wizard.firstName.label" })
  firstName!: string;

  @required()
  @uipageprop(2)
  @uielement("ngx-decaf-crud-field", { type: "email", label: "wizard.email.label" })
  email!: string;

  constructor(arg?: ModelArg<RegistrationWizard>) {
    super(arg);
  }
}

// Grid layout: cells come from @uilayoutprop(col, row).
@model()
@uilayout("ngx-decaf-layout", 2, 2, { class: "profile-grid" })
export class ProfileLayout extends Model {
  @uilayoutprop(1, 1)
  @uielement("ngx-decaf-crud-field", { type: "text", label: "profile.firstName.label" })
  firstName!: string;

  @uilayoutprop(2, 1)
  @uielement("ngx-decaf-crud-field", { type: "text", label: "profile.lastName.label" })
  lastName!: string;

  @uiorder(2)
  @uielement("ngx-decaf-crud-field", { type: "email", label: "profile.email.label" })
  email!: string;

  constructor(arg?: ModelArg<ProfileLayout>) {
    super(arg);
  }
}

// Table columns: @uitablecol(sequence?, valueParserFn?).
@model()
@uimodel("ngx-decaf-crud-form")
export class Invoice extends Model {
  @uitablecol(1)
  @uielement("ngx-decaf-crud-field", { type: "text", label: "invoice.number.label" })
  number!: string;

  @uitablecol(2, (value) => `${Number(value ?? 0).toFixed(2)}`)
  @uielement("ngx-decaf-crud-field", { type: "number", label: "invoice.total.label" })
  total!: number;

  constructor(arg?: ModelArg<Invoice>) {
    super(arg);
  }
}
```

`@uiorder(order?)` sorts fields; use a number or `UIKeys.FIRST` /
`UIKeys.LAST`. `@uihandlers(props?)` attaches class-level event handlers, while
`@uion(event, handler)` / `@uion(events)` (and the `@uionclick` /
`@uionrender` wrappers) attach per-property lifecycle handlers. `@uichild(clazz,
tag, props?, isArray?, serialize?)` renders a nested model with an optional tag
override.

## Creating a Custom Rendering Engine

Extend `RenderingEngine`. The base constructor registers the engine by flavour
and requires every abstract member to be implemented.

```typescript
import { InternalError } from "@decaf-ts/db-decorators";
import { Model } from "@decaf-ts/decorator-validation";
import {
  DecafComponent,
  DecafSpinnerOptions,
  DecafToastOptions,
  IDecafModal,
  IDecafRouter,
  IDecafSpinner,
  IDecafToast,
  RenderingEngine,
  ResolvedFieldDefinition,
} from "@decaf-ts/ui-decorators";

type ReactElement = { type: string; props: Record<string, any> };

class ReactRenderingEngine extends RenderingEngine<ReactElement, ReactElement> {
  constructor() {
    super("react"); // registers this flavour; must be unique
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {},
    ..._args: any[]
  ): ReactElement {
    const fieldDef = this.toFieldDefinition(model, globalProps);
    return this.createReactElement(fieldDef);
  }

  private createReactElement(
    fieldDef: ResolvedFieldDefinition<ReactElement>
  ): ReactElement {
    // Read the resolved visibility decision, never `props.hidden`.
    const hidden = fieldDef.props.visibility.hidden;
    return {
      type: fieldDef.tag,
      props: {
        ...fieldDef.props,
        "aria-hidden": hidden,
        children: (fieldDef.children ?? []).map((child) =>
          this.createReactElement(child as ResolvedFieldDefinition<ReactElement>)
        ),
      },
    };
  }

  async getModal<C extends DecafComponent<Model>>(
    _component: Partial<C>,
    ..._args: any[]
  ): Promise<IDecafModal> {
    throw new InternalError("ReactRenderingEngine.getModal is not implemented");
  }

  async getToast(_options: DecafToastOptions): Promise<IDecafToast> {
    throw new InternalError("ReactRenderingEngine.getToast is not implemented");
  }

  async getSpinner(_options: DecafSpinnerOptions): Promise<IDecafSpinner> {
    throw new InternalError("ReactRenderingEngine.getSpinner is not implemented");
  }

  router(): IDecafRouter {
    throw new InternalError("ReactRenderingEngine.router is not implemented");
  }
}

// Constructing the engine registers it as the current engine for its flavour.
const engine = new ReactRenderingEngine();

@model()
@uimodel("div")
@renderedBy("react")
class ReactModel extends Model {}
```

`RenderingEngine.get(flavour?)` returns a registered engine (the current one
when no flavour is given). Registered engines self-register in their constructor
and `register()` stores the instance, so `get()` normally returns an already
constructed instance; its private `getOrBoot()` only constructs and calls
`initialize()` (without awaiting it) when the cache/current entry is a
constructor rather than an instance. `RenderingEngine.render(model, ...args)`
routes to the engine named by `@renderedBy`, falling back to the current engine.

## Integration with Validation

UI decorators read validation metadata from `@decaf-ts/decorator-validation`
and emit corresponding field properties (`required`, `minlength`, `maxlength`,
`pattern`, `min`, `max`, `type`, date `format`, etc.).

```typescript
import {
  Model,
  ModelArg,
  model,
  required,
  email,
  minlength,
  pattern,
} from "@decaf-ts/decorator-validation";
import { uimodel, uielement } from "@decaf-ts/ui-decorators";

@model()
@uimodel("ngx-decaf-crud-form", { class: "registration-form" })
export class RegistrationForm extends Model {
  @required()
  @minlength(3)
  @uielement("ngx-decaf-crud-field", { type: "text", label: "registration.username.label" })
  username!: string;

  @required()
  @email()
  @uielement("ngx-decaf-crud-field", { type: "email", label: "registration.email.label" })
  email!: string;

  @required()
  @minlength(8)
  @pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).*$/)
  @uielement("ngx-decaf-crud-field", { type: "password", label: "registration.password.label" })
  password!: string;

  constructor(arg?: ModelArg<RegistrationForm>) {
    super(arg);
  }
}

const registration = new RegistrationForm();
registration.username = "john";
const errors = registration.hasErrors();
if (errors) {
  console.error("Validation errors:", errors);
}
```

## User Request Resolution Engine

`@decaf-ts/ui-decorators/user-requests` is framework-agnostic (no Angular or
DOM imports). Register a handler class with `@userRequest(reference)` and
dispatch it through the static `UserRequestHandler` methods.

```typescript
import { ContextualArgs } from "@decaf-ts/core";
import {
  UserRequestHandler,
  userRequest,
} from "@decaf-ts/ui-decorators/user-requests";
import type { UserRequest } from "@decaf-ts/ui-decorators/user-requests";

export interface UserData {
  name: string;
  email: string;
}

@userRequest("user-data")
export class UserDataUserRequestHandler extends UserRequestHandler<UserData> {
  async handle(
    request: UserRequest<UserData>,
    ...args: ContextualArgs<any>
  ): Promise<UserData> {
    const { log, ctxArgs } = await this.logCtx(
      [request, ...args],
      this.handle,
      true
    );
    log.info(`Resolving user-data request ${request.id}`);
    const submitted = await this.getInput(request, ...ctxArgs);
    return {
      name: submitted.name.trim(),
      email: submitted.email.toLowerCase(),
    };
  }
}

// The handler module must have been imported so @userRequest ran.
const result = await UserRequestHandler.handle(
  { id: "user-data-1", type: "user-data", payload: { name: " John ", email: "J@EXAMPLE.COM" } },
  renderingEngine // any RenderingEngine exposing getModal/getToast/getSpinner/router
);
```

`UserRequestHandler.handle(request, renderingEngine)` resolves the handler by
`request.type || request.id`, instantiates it with the rendering-engine facade,
and calls `handle`. `getHandler(reference)` and `getMetadata(target)` expose
the registered constructor and metadata. Handlers drive the facade through
`getModal`, `getToast`, `getSpinner`, and `router`; users cancel by rejecting
with `CancelledError`.

## FAQ and Known Issues

**Why does `model.render()` throw?**
Either no rendering engine is registered, or `installUiDecorators()` has not run
(so `Model.prototype.render` is absent). Import a rendering integration (for
example `@decaf-ts/for-angular`) or construct a `RenderingEngine` subclass so
its flavour is registered, and call `installUiDecorators()` (or use the free
`render(model, ...)` function).

**Why is `props.hidden` missing from the rendered definition?**
`props.hidden` is an authored input only: the engine resolves it once and
strips it. Read `props.visibility.hidden` instead. `hideSatisfied` was removed
and is not part of the contract.

**Why did `@showFor`/`@renderIf` or a class-level gate not omit the root definition?**
Unsatisfied render gates set `renderSatisfied: false` and omit the field/subtree
from `children`; for a failed class-level gate the engine returns a root stub
with `renderSatisfied: false` (so the root still exists for inspection) rather
than deleting it. `@hideOn`/`@hideFor`/`@hidden` instead keep the definition in
the tree with `visibility.hidden === true`.

**Why are my model constructor arguments ignored?**
By default `Model` copies constructor arguments into matching properties. If
they seem ignored, check that your subclass calls `super(args)` and does not
override property assignment after it. A custom builder installed with
`Model.setBuilder(...)` takes over construction; `ModelRegistryManager`'s
`getBuilder()` falls back to `Model.fromModel` when no builder was set.

**Why does `@uielement("input", ...)` not render in for-angular?**
for-angular expects a registered component selector such as
`ngx-decaf-crud-field`; HTML primitive tags are not registered dynamic
components. Use a registered `ngx-decaf-*` selector (or your own `@Dynamic()`
component).

**Why does `new MyEngine()` fail with "Rendering engine under ... already exists"?**
`RenderingEngine` registers each flavour in a static cache. Use a unique
`super(flavour)` string per engine and construct it once, or catch the
duplicate-registration error at boot.

**Why is my `@userRequest` handler reported as missing?**
Registration happens when the decorator runs. Import the handler module before
dispatching through `UserRequestHandler.handle(...)`, or use
`UserRequestHandler.getHandler(reference)` to verify it is registered.

**Which import should I use for visibility helpers?**
`resolveAuthoredHidden`, `resolveVisibilityProps`, `evaluateVisibility`, and
related helpers are exported from the package root
(`@decaf-ts/ui-decorators`).

**How do I inspect authored hidden visibility statically?**
Use the free functions `uiHiddenOn(model, prop)` / `uiIsHiddenOn(model, prop)`
to get the hidden CRUD operations (`CrudOperationKeys[] | false`), or pass a
third operation argument for a single-operation boolean. After
`installUiDecorators()` the same reads are available as `Model.uiHiddenOn` /
`Model.uiIsHiddenOn` (aliases).

**Why are validation messages not translated?**
Call `installUiDecorators()` and set `BaseValidator.translateService` (or
`UIValidator.translateService`) to an object exposing `translate(...)`. The
facade installs the translation delegation on `BaseValidator.prototype`; message
formatting falls back to the original decorator-validation message when unset.
Reset the static to `undefined` after tests.

## Coding Principles

- group similar functionality in folders (analog to namespaces but without any namespace declaration)
- one class per file;
- one interface per file (unless interface is just used as a type);
- group types as other interfaces in a types.ts file per folder;
- group constants or enums in a constants.ts file per folder;
- group decorators in a decorators.ts file per folder;
- always import from the specific file, never from a folder or index file (exceptions for dependencies on other packages);
- prefer the usage of established design patters where applicable:
  - Singleton (can be an anti-pattern. use with care);
  - factory;
  - observer;
  - strategy;
  - builder;
  - etc;

## Release Documentation Hooks
Stay aligned with the automated release pipeline by reviewing [Dependencies](./workdocs/reports/DEPENDENCIES.md) after trying these recipes.


### Related

[![decaf-ts](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=decaf-ts)](https://github.com/decaf-ts/decaf-ts)
[![decorator-validation](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=decorator-validation)](https://github.com/decaf-ts/decorator-validation)
[![db-decorators](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=db-decorators)](https://github.com/decaf-ts/db-decorators)


### Social

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/decaf-ts/)




#### Languages

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![ShellScript](https://img.shields.io/badge/Shell_Script-121011?style=for-the-badge&logo=gnu-bash&logoColor=white)

## Getting help

If you have bug reports, questions or suggestions please [create a new issue](https://github.com/decaf-ts/ts-workspace/issues/new/choose).

## Contributing

I am grateful for any contributions made to this project. Please read [this](./workdocs/tutorials/Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/tutorials/Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is licensed under the [Mozilla Public License 2.0 (MPL-2.0)](./LICENSE.md).

By developers, for developers...
