![Banner](./workdocs/assets/decaf-logo.svg)

## User Interface Decorators

A TypeScript library that provides a declarative approach to UI rendering through model decorators. It extends the functionality of `@decaf-ts/decorator-validation` by adding UI rendering capabilities to models, allowing them to be automatically rendered as UI components with proper validation and styling.

The library offers a flexible rendering engine architecture that can be extended to support different UI frameworks (React, Angular, HTML5, etc.) while maintaining a consistent model-driven approach to UI development. It bridges the gap between data models and their visual representation, enabling developers to define UI behavior directly on their domain models.

> Release docs refreshed on 2025-11-26. See [workdocs/reports/RELEASE_NOTES.md](./workdocs/reports/RELEASE_NOTES.md) for ticket summaries.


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


### How to Use

- [Initial Setup](../../workdocs/tutorials/For%20Developers.md#_initial-setup_)
- [Installation](../../workdocs/tutorials/For%20Developers.md#installation)

## Basic Usage

### Creating a UI Model

The most basic usage involves decorating a model class with `@uimodel` to make it renderable:

```typescript
import { Model, attribute } from '@decaf-ts/decorator-validation';
import { uimodel, uielement } from '@decaf-ts/ui-decorators';

@uimodel()
class UserProfile extends Model {
  @attribute()
  @uielement('input', { type: 'text', placeholder: 'Enter your name' })
  name: string;

  @attribute()
  @uielement('input', { type: 'email', placeholder: 'Enter your email' })
  email: string;
}

// Create an instance
const user = new UserProfile();
user.name = 'John Doe';
user.email = 'john@example.com';

// Render the model (the actual rendering depends on the registered rendering engine)
const renderedUI = user.render();
```

### Customizing UI Model Rendering

You can customize how a model is rendered by providing a tag and properties to the `@uimodel` decorator:

```typescript
import { Model, attribute } from '@decaf-ts/decorator-validation';
import { uimodel, uielement } from '@decaf-ts/ui-decorators';

@uimodel('div', { class: 'user-card', style: 'border: 1px solid #ccc; padding: 16px;' })
class UserCard extends Model {
  @attribute()
  @uielement('h2', { class: 'user-name' })
  name: string;

  @attribute()
  @uielement('p', { class: 'user-bio' })
  bio: string;
}
```

### Specifying a Rendering Engine

You can specify which rendering engine to use for a particular model:

```typescript
import { Model, attribute } from '@decaf-ts/decorator-validation';
import { uimodel, renderedBy, uielement } from '@decaf-ts/ui-decorators';

@uimodel()
@renderedBy('react')
class ReactComponent extends Model {
  @attribute()
  @uielement('input', { type: 'text' })
  title: string;
}
```

### Mapping Properties to UI Elements

The `@uielement` decorator maps a model property to a specific UI element:

```typescript
import { Model, attribute, required, minLength, maxLength } from '@decaf-ts/decorator-validation';
import { uimodel, uielement } from '@decaf-ts/ui-decorators';

@uimodel('form')
class LoginForm extends Model {
  @attribute()
  @required()
  @minLength(3)
  @maxLength(50)
  @uielement('input', { 
    type: 'text', 
    placeholder: 'Username', 
    class: 'form-control' 
  })
  username: string;

  @attribute()
  @required()
  @minLength(8)
  @uielement('input', { 
    type: 'password', 
    placeholder: 'Password', 
    class: 'form-control' 
  })
  password: string;

  @attribute()
  @uielement('button', { 
    type: 'submit', 
    class: 'btn btn-primary' 
  })
  submitButton: string = 'Login';
}
```

### Mapping Properties to Component Properties

The `@uiprop` decorator maps a model property to a UI component property:

```typescript
import { Model, attribute } from '@decaf-ts/decorator-validation';
import { uimodel, uiprop } from '@decaf-ts/ui-decorators';

@uimodel('user-profile-component')
class UserProfile extends Model {
  @attribute()
  @uiprop() // Will be passed as 'fullName' to the component
  fullName: string;

  @attribute()
  @uiprop('userEmail') // Will be passed as 'userEmail' to the component
  email: string;

  @attribute()
  @uiprop('userData', true) // Will be passed as stringified JSON
  userData: Record<string, any>;
}
```

### Controlling Property Visibility

You can control when properties are visible using the `@hideOn` and `@hidden` decorators:

```typescript
import { Model } from '@decaf-ts/decorator-validation';
import { uimodel, uielement, hideOn, hidden, hideFor, showFor, renderIf } from '@decaf-ts/ui-decorators';
import { OperationKeys } from '@decaf-ts/db-decorators';

@uimodel()
class User extends Model {
  @uielement('input', { type: 'text' })
  username: string;

  @uielement('input', { type: 'password' })
  @hideOn(OperationKeys.READ) // Hide during READ operations
  password: string;

  @uielement('input', { type: 'text' })
  @hidden() // Completely hidden in all operations
  internalId: string;

  @uielement('input', { type: 'text' })
  @hideFor('tenant:beta') // Hide for a specific namespace
  betaOnlyNotes: string;

  @uielement('input', { type: 'text' })
  @showFor('tenant:alpha') // Only show for a specific namespace
  alphaOnlyNotes: string;

  @uielement('input', { type: 'text' })
  @renderIf('tenant:alpha') // Alias for showFor
  alphaOnlyNotesCopy: string;
}
```

When rendering, pass the active namespace as `globalProps.namespace` or `globalProps.namespaces`. The rendering engine filters fields that use `hideFor`, `showFor`, or `renderIf` against those namespaces.

The decorators above only author visibility metadata. The rendering engine resolves that metadata once per render pass and exposes the result through the contract v2 payload, `props.visibility.hidden`. When you render a field definition -- for example inside a custom rendering engine -- read that key:

```typescript
const fieldDef = engine.toFieldDefinition(model, globalProps);
const isHidden = fieldDef.props.visibility.hidden; // authoritative boolean
```

Do not branch on the deprecated keys:

- `props.hidden` is authored metadata (`boolean | CrudOperationKeys[] | string | (ctx) => boolean`) that the engine leaves verbatim. It is not a resolved decision and is scheduled for removal in contract v3.
- `props.hideSatisfied` (and `FieldDefinition.hideSatisfied`) is a deprecated mirror of `!props.visibility.hidden`; it is never an input to an engine decision and is scheduled for removal in contract v3.
- `fieldDef.renderSatisfied === false` is a different outcome: the definition was omitted. `visibility.hidden === true` keeps the definition in the tree.

`UI_VISIBILITY_CONTRACT_VERSION` and `UI_VISIBILITY_CONTRACT_FIXTURE_HASH` are exported for consumers that verify the shared contract fixture (`tests/contract/ui-visibility.contract.json`).

Run `npm run contract:check` after `npm run build` to verify the shipped fixture
hash, `UI_VISIBILITY_CONTRACT_VERSION` and the contract-v2 resolution API
locally; add `-- --consumer ../for-angular` to include the consumer-range check.
`publish-on-release.yaml` runs `visibility-contract.yaml` as the `contract-gate`
job before `npm publish`, so a contract bump without a matching for-angular range
cannot ship.

### Rendering Lists of Models

You can render lists of models using the `@uilistmodel` and `@uilistprop` decorators:

```typescript
import { Model, list } from '@decaf-ts/decorator-validation';
import { uimodel, uilistmodel, uilistprop, uielement } from '@decaf-ts/ui-decorators';

// Define a list item model
@uimodel()
@uilistmodel('li', { class: 'todo-item' })
class TodoItem extends Model {
  @uielement('span', { class: 'todo-text' })
  text: string;

  @uielement('input', { type: 'checkbox' })
  completed: boolean;
}

// Define a list container model
@uimodel('div', { class: 'todo-app' })
class TodoList extends Model {
  @uielement('h1')
  title: string = 'My Todo List';

  @list(TodoItem)
  @uilistprop('items', { class: 'todo-items-container' })
  items: TodoItem[];
}

// Usage
const todoList = new TodoList();
todoList.items = [
  new TodoItem({ text: 'Learn TypeScript', completed: true }),
  new TodoItem({ text: 'Build a UI with decorators', completed: false })
];

const renderedList = todoList.render();
```

## Creating a Custom Rendering Engine

To implement a custom rendering engine for a specific UI framework, you need to extend the `RenderingEngine` abstract class:

```typescript
import { Model } from '@decaf-ts/decorator-validation';
import { RenderingEngine, FieldDefinition } from '@decaf-ts/ui-decorators';

// Define the output type for your rendering engine
type ReactElement = any; // Replace with actual React element type

// Create a custom rendering engine for React
class ReactRenderingEngine extends RenderingEngine<ReactElement> {
  constructor() {
    super('react'); // Specify the engine flavor
  }

  // Initialize the engine (required abstract method)
  async initialize(...args: any[]): Promise<void> {
    // Import React or perform any other initialization
    this.initialized = true;
  }

  // Implement the render method (required abstract method)
  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {},
    ...args: any[]
  ): ReactElement {
    // Convert the model to a field definition
    const fieldDef = this.toFieldDefinition(model, globalProps);

    // Convert the field definition to a React element
    return this.createReactElement(fieldDef);
  }

  // Helper method to create React elements
  private createReactElement(fieldDef: FieldDefinition<ReactElement>): ReactElement {
    // Contract v2: read the resolved visibility decision, never `props.hidden`.
    const hidden = fieldDef.props.visibility?.hidden ?? false;

    // Implementation would use React.createElement or JSX
    // This is just a placeholder
    return {
      type: fieldDef.tag,
      props: {
        ...fieldDef.props,
        'aria-hidden': hidden,
        children: fieldDef.children?.map(child => this.createReactElement(child)),
      }
    };
  }
}

// Register the custom rendering engine
new ReactRenderingEngine();

// Now models can specify to use this engine
@uimodel()
@renderedBy('react')
class ReactComponent extends Model {
  // ...
}
```

## Integration with Validation

The UI decorators library automatically integrates with the validation system from `@decaf-ts/decorator-validation`:

```typescript
import { Model, required, email, minLength, pattern } from '@decaf-ts/decorator-validation';
import { uimodel, uielement } from '@decaf-ts/ui-decorators';

@uimodel('form', { class: 'registration-form' })
class RegistrationForm extends Model {
  @required()
  @minLength(3)
  @uielement('input', { type: 'text', placeholder: 'Username' })
  username: string;

  @required()
  @email()
  @uielement('input', { type: 'email', placeholder: 'Email' })
  email: string;

  @required()
  @minLength(8)
  @pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).*$/) // Requires lowercase, uppercase, and digit
  @uielement('input', { type: 'password', placeholder: 'Password' })
  password: string;

  // Validation will be automatically applied to the rendered UI elements
}
```

## Complete Example

Here's a complete example showing how to use the UI decorators library to create a user registration form:

```typescript
import { Model, attribute, required, email, minLength, maxLength, pattern } from '@decaf-ts/decorator-validation';
import { uimodel, uielement, renderedBy } from '@decaf-ts/ui-decorators';

@uimodel('form', { class: 'registration-form', id: 'user-registration' })
@renderedBy('html5') // Use the HTML5 rendering engine
class UserRegistration extends Model {
  @required()
  @minLength(2)
  @maxLength(50)
  @uielement('input', { 
    type: 'text', 
    placeholder: 'First Name',
    class: 'form-control'
  })
  firstName: string;

  @required()
  @minLength(2)
  @maxLength(50)
  @uielement('input', { 
    type: 'text', 
    placeholder: 'Last Name',
    class: 'form-control'
  })
  lastName: string;

  @required()
  @email()
  @uielement('input', { 
    type: 'email', 
    placeholder: 'Email Address',
    class: 'form-control'
  })
  email: string;

  @required()
  @minLength(8)
  @pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
  @uielement('input', { 
    type: 'password', 
    placeholder: 'Password (min 8 chars, include uppercase, lowercase, number, and special char)',
    class: 'form-control'
  })
  password: string;

  @required()
  @uielement('select', { class: 'form-control' })
  country: string;

  @attribute()
  @uielement('textarea', { 
    placeholder: 'Tell us about yourself',
    class: 'form-control',
    rows: 4
  })
  bio: string;

  @uielement('input', { 
    type: 'checkbox',
    class: 'form-check-input'
  })
  acceptTerms: boolean = false;

  @uielement('button', { 
    type: 'submit',
    class: 'btn btn-primary'
  })
  submitButton: string = 'Register';
}

// Create an instance
const registration = new UserRegistration();

// Render the form
const form = registration.render();

// Check for validation errors
const errors = registration.hasErrors();
if (errors) {
  console.error('Validation errors:', errors);
}
```

This example demonstrates how to create a complete registration form with various input types and validation rules, all defined declaratively using decorators.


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
Stay aligned with the automated release pipeline by reviewing [Release Notes](./workdocs/reports/RELEASE_NOTES.md) and [Dependencies](./workdocs/reports/DEPENDENCIES.md) after trying these recipes (updated on 2025-11-26).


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

I am grateful for any contributions made to this project. Please read [this](./workdocs/98-Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/98-Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is licensed under the Mozilla Public License 2.0 (MPL-2.0). See `./LICENSE.md` for a Fair Usage Addendum that explains when AGPL-3.0 applies (automated AI/Decaf MCP code generation and non-deterministic UI generation).

By developers, for developers...
