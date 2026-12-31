import { LoggedClass } from "@decaf-ts/logging";
import { UIEventProperty, UIFunctionLike } from "./types";
import { Model } from "@decaf-ts/decorator-validation";
import { IRepository, OperationKeys } from "@decaf-ts/db-decorators";
import { DecafEventHandler } from "./DecafEventHandler";
import { isClassConstructor } from "./utils";

/**
 * @description Resolved callbacks of a component, keyed by handler or event name.
 * @summary The one type behind the `events` and `handlers` registries, shared by the base class and
 * by framework subclasses that expose the registry through another source (such as a signal).
 * @typedef CallbackRegistry
 * @memberOf module:ui-decorators/ui
 */
export type CallbackRegistry = Record<string, UIFunctionLike>;

/**
 * @description A registry as a component member holds it: the {@link CallbackRegistry} record or a
 * callable returning it with an `update` method (a signal-like source).
 * @summary Subclasses may expose their registries through a signal; the base class accepts both
 * shapes so the same parser writes into a plain record or a signal-backed registry.
 * @typedef CallbackRegistrySource
 * @memberOf module:ui-decorators/ui
 */
type CallbackRegistryGetter = () => CallbackRegistry;

export type CallbackRegistrySource =
  | CallbackRegistry
  | CallbackRegistryGetter & {
      update(fn: (value: CallbackRegistry) => CallbackRegistry): void;
    };

/**
 * @description Resolves one event factory into its callback.
 * @summary The factory is invoked once. When it returns a class, the member named like the event
 * key is the callback (none when the class has no such member). Any other result keeps the original
 * function, so an inline arrow receives the hook arguments later. A factory returning a promise
 * (`async () => Class`) also resolves the class; when the promise settles with neither a class nor
 * a function, the original function is the callback.
 * @param key - Event name, also the class member that handles it.
 * @param fn - Event factory declared by the decorator.
 * @return The callback, or undefined when the resolved class has no member for the key.
 * @function resolveEvent
 * @memberOf module:ui-decorators/ui
 */
export function resolveEvent(
  key: string,
  fn: UIFunctionLike
): UIFunctionLike | undefined {
  const evt = fn();
  if (evt && typeof (evt as { then?: unknown }).then === "function") {
    return async function (this: unknown, ...args: unknown[]): Promise<unknown> {
      const resolved = await evt;
      if (
        isClassConstructor<Record<string, UIFunctionLike | undefined>>(
          resolved
        )
      ) {
        return new resolved()[key]?.apply(this, args);
      }
      return (
        (typeof resolved === "function" ? resolved : fn) as UIFunctionLike
      ).apply(this, args);
    };
  }
  if (
    isClassConstructor<Record<string, UIFunctionLike | undefined>>(evt)
  ) {
    return new evt()[key] as UIFunctionLike | undefined;
  }
  return fn;
}

/**
 * @description Resolves one handler declaration into its callback.
 * @summary A handler class is instantiated and its member named like the key is the callback; when
 * the class has no such member, `handle` is used. Plain functions are kept as is. The callback is
 * unbound: callers bind it to the component when they invoke it.
 * @param key - Handler name, also the class member that handles it.
 * @param fn - Handler declared by the decorator (class or function).
 * @return The callback.
 * @function resolveHandler
 * @memberOf module:ui-decorators/ui
 */
export function resolveHandler(key: string, fn: UIFunctionLike): UIFunctionLike {
  if (!isClassConstructor<DecafEventHandler>(fn)) return fn;
  const clazz = new fn() as DecafEventHandler;
  return (key in clazz
    ? clazz[key as keyof DecafEventHandler]
    : clazz.handle) as UIFunctionLike;
}

/**
 * @description Writes resolved callbacks into an `events` or `handlers` registry.
 * @summary The registry is a plain record or a signal-like source, so both shapes are accepted: a
 * source exposing `update` is merged through it, a plain record is assigned key by key.
 * @param registry - Registry to write into.
 * @param resolved - Callbacks keyed by event name.
 * @function writeRegistry
 * @memberOf module:ui-decorators/ui
 */
export function writeRegistry(registry: unknown, resolved: UIEventProperty): void {
  if (typeof registry === "function" && "update" in registry) {
    (
      registry as {
        update(fn: (value: UIEventProperty) => UIEventProperty): void;
      }
    ).update((current: UIEventProperty) => ({ ...current, ...resolved }));
  } else if (registry && typeof registry === "object") {
    Object.assign(registry, resolved);
  }
}

/**
 * @description Runs the `render` hooks of a component: handlers first, then events.
 * @summary Each hook is awaited and bound to the component, and is called as
 * `(component, name, value)`. Registries are read from the instance, as a callable source or a
 * plain record.
 * @param instance - Component whose resolved registries hold the hooks.
 * @param name - Component name handed to the hooks.
 * @param value - Component value handed to the hooks.
 * @function runRenderHooks
 * @memberOf module:ui-decorators/ui
 */
export async function runRenderHooks(
  instance: unknown,
  name: unknown,
  value: unknown
): Promise<void> {
  const component = instance as Record<string, unknown>;
  for (const key of ["handlers", "events"]) {
    const registry =
      typeof component[key] === "function"
        ? (component[key] as () => Record<string, unknown>)()
        : component[key];
    const hook = (registry as Record<string, unknown> | undefined)?.["render"];
    if (typeof hook === "function")
      await hook.bind(instance)(instance, name, value);
  }
}

/**
 * @description Base class for all Decaf UI components
 * @summary Base class for all Decaf UI components, providing common state management,
 * logging, localization, navigation hooks, CRUD context metadata, and
 * repository integration used by higher-level decorators and renderers.
 */
export abstract class DecafComponent<M extends Model> extends LoggedClass {
  /**
   * @description Data model or model name for component operations.
   * @summary The data model that this component will use for CRUD operations. This can be provided
   * as a Model instance, a model constructor, or a string representing the model's registered name.
   * When set, this property provides the component with access to the model's schema, validation rules,
   * and metadata needed for rendering and data operations.
   */
  model: any;

  /**
   * @description Primary key value of the current model instance.
   * @summary Specifies the primary key value for the current model record being displayed or
   * manipulated by the component. This identifier is used for CRUD operations that target
   * specific records, such as read, update, and delete operations. The value corresponds to
   * the field designated as the primary key in the model definition.
   */
  modelId?: any;

  /**
   * @description Pre-built filtering expression applied to repository queries.
   * @summary Supply a custom `AttributeOption` to control how records are constrained. When omitted,
   * the directive derives a condition from `filterBy` or `pk`, comparing it against `modelId`.
   */
  filter!: any;

  /**
   * @description Model field used when generating the default condition.
   * @summary Indicates which key should be compared to `modelId` when `filter` is not provided.
   * Defaults to the configured primary key so overrides are only needed for custom lookups.
   */
  filterBy!: any;

  /**
   * @description The CRUD operation type to be performed on the model.
   * @summary Specifies which operation (Create, Read, Update, Delete) this component instance
   * should perform. This determines the UI behavior, form configuration, and available actions.
   * The operation affects form validation, field availability, and the specific repository
   * method called during data submission.
   *
   * @type {OperationKeys}
   */
  operation?: any;

  /**
   * @description Router instance for programmatic navigation.
   * @summary Injected Router service used for programmatic navigation between routes
   * in the application. This service enables navigation to different views and operations,
   * handles route parameters, and manages the browser's navigation history.
   * @protected
   */
  router?: any;

  /**
   * @description Name identifier for the component instance.
   * @summary Provides a string identifier that can be used to name or label the component
   * instance. This name can be used for debugging purposes, logging, or to identify specific
   * component instances within a larger application structure. It serves as a human-readable
   * identifier that helps distinguish between multiple instances of the same component type.
   */
  name!: any;

  /**
   * @description Parent component identifier for hierarchical component relationships.
   * @summary Specifies the identifier of the parent component in a hierarchical component structure.
   * This property establishes a parent-child relationship between components, allowing for
   * proper nesting and organization of components within a layout. It can be used to track
   * component dependencies and establish component hierarchies for rendering and event propagation.
   */
  childOf!: any;

  /**
   * @description Unique identifier for the component instance.
   * @summary A unique identifier automatically generated for each component instance.
   * This UID is used for DOM element identification, component tracking, and debugging purposes.
   * By default, it generates a random 16-character value, but it can be explicitly set via input.
   */
  uid?: any;

  /**
   * @description Primary key field name for the data model.
   * @summary Specifies which field in the model should be used as the primary key.
   * This is typically used for identifying unique records in operations like update and delete.
   * If not explicitly set, it defaults to the repository's configured primary key or 'id'.
   */
  pk!: any;

  /**
   * @description Translation service for application internationalization.
   * @summary Injected service that provides translation capabilities for UI text.
   * Used to translate button labels, validation messages, and other text content based
   * on the current locale setting, enabling multilingual support throughout the application.
   * @protected
   */
  translateService!: any;

  /**
   * @description Angular change detection service for manual change detection control.
   * @summary Injected service that provides manual control over change detection cycles.
   * This is essential for ensuring that programmatic DOM changes (like setting accordion
   * attributes) are properly reflected in the component's state and trigger appropriate
   * view updates when modifications occur outside the normal Angular change detection flow.
   * @protected
   */
  protected changeDetectorRef?: any;

  /**
   * @description Controls field visibility based on CRUD operations.
   * @summary Can be a boolean or an array of operation keys where the field should be hidden.
   */
  hidden?: any;

  /**
   * @description Label for the file upload field.
   * @summary Provides a user-friendly label for the file upload input.
   */
  label?: any;

  /**
   * @description Whether the field is read-only.
   */
  readonly?: any;

  /**
   * @description Flag to enable or disable dark mode support for the component.
   * @summary When enabled, the component will automatically detect the system's dark mode
   * preference using the media service and apply appropriate styling classes. This flag
   * controls whether the component should respond to dark mode changes and apply the
   * dark palette class to its DOM element. By default, dark mode support is disabled.
   * @protected
   */
  protected enableDarkMode: any = true;

  /**
   * @description Flag to enable or disable dark mode support for the component.
   * @summary When enabled, the component will automatically detect the system's dark mode
   * preference using the media service and apply appropriate styling classes. This flag
   * controls whether the component should respond to dark mode changes and apply the
   * dark palette class to its DOM element. By default, dark mode support is disabled.
   * @protected
   */
  protected isDarkMode: any = false;

  /**
   * @description Current locale identifier for component internationalization.
   * @summary Specifies the locale code (e.g., 'en-US', 'pt-BR') used for translating UI text
   * and formatting data according to regional conventions. This property can be set to override
   * the default application locale for this specific component instance, enabling per-component
   * localization when needed.
   */
  locale?: any;

  /**
   * @description Configuration for list item rendering behavior.
   * @summary Defines how list items should be rendered in the component.
   * This property holds a configuration object that specifies the tag name
   * and other properties needed to render list items correctly. The tag property
   * identifies which component should be used to render each item in a list.
   * Additional properties can be included to customize the rendering behavior.
   */
  item: any = { tag: "" };

  /**
   * @description Dynamic properties configuration for runtime customization.
   * @summary Contains key-value pairs of dynamic properties that can be applied to the component
   * at runtime. This flexible configuration object allows for dynamic property assignment without
   * requiring explicit input bindings for every possible configuration option. Properties from
   * this object are parsed and applied to the component instance through the parseProps method,
   * enabling customizable component behavior based on external configuration.
   */
  props: any = {};

  /**
   * @description Base route path for component navigation.
   * @summary Defines the base route path used for navigation actions related to this component.
   * This is often used as a prefix for constructing navigation URLs when transitioning between
   * different operations or views. The route helps establish the component's position in the
   * application's routing hierarchy.
   */
  route?: any = "";

  /**
   * @description Controls whether borders are displayed around the component.
   * @summary Boolean flag that determines if the component should be visually outlined with borders.
   * When true, borders are shown to visually separate the component from surrounding content.
   */
  borders: any = false;

  /**
   * @description Component name identifier for logging and localization contexts.
   * @summary Stores the component's name which is used as a key for logging contexts
   * and as a base for locale resolution.
   * @protected
   */
  protected componentName?: any;

  /**
   * @description Root key for component locale context resolution.
   * @summary Defines the base key used to resolve localization contexts for this component.
   * If not explicitly provided, it defaults to the component's name. This key is used to
   * load appropriate translation resources and locale-specific configurations.
   * @protected
   */
  protected localeRoot?: any;

  /**
   * @description Current value of the component.
   * @summary Can be a string, number, date, or array of string or objects.
   */
  value?: any;

  /**
   * @description Reference to CRUD operation constants for template usage.
   * @summary Exposes the OperationKeys enum to the component template, enabling
   * conditional rendering and behavior based on operation types. This protected
   * readonly property ensures that template logic can access operation constants
   * while maintaining encapsulation and preventing accidental modification.
   * @protected
   * @readonly
   */
  protected readonly OperationKeys = OperationKeys;

  /**
   * @description Angular Location service.
   * @summary Injected service that provides direct access to the browser's URL and history.
   * Unlike the Router, Location allows for low-level manipulation of the browser's history stack
   * and URL path, such as programmatically navigating back or forward, or updating the URL without
   * triggering a route change. This is useful for scenarios where you need to interact with the
   * browser history or URL outside of Angular's routing system, such as closing modals, handling
   * popstate events, or supporting custom navigation logic.
   *
   */
  location!: any;

  /**
   * @description Repository instance for data layer operations.
   * @summary Provides a connection to the data layer for retrieving and manipulating data.
   * This is an instance of the DecafRepository class, initialized lazily in the repository getter.
   * The repository is used to perform CRUD (Create, Read, Update, Delete) operations on the
   * data model and provides methods for querying and filtering data based on specific criteria.
   *
   * @protected
   */
  protected _repository?: IRepository<M>;

  /**
   * @description Initialization status flag for the component.
   * @summary Tracks whether the component has completed its initialization process.
   * This flag is used to prevent duplicate initialization and to determine if
   * certain operations that require initialization can be performed.
   * @default false
   */
  protected initialized: any = false;

  /** @description Event callback registry populated by {@link parseEvents}. */
  public events: CallbackRegistrySource = {};

  /** @description Decorator handler registry populated by {@link parseHandlers}. */
  public handlers: CallbackRegistrySource = {};

  protected constructor() {
    super();
  }

  get repository(): IRepository<M> {
    return this._repository as IRepository<M>;
  }

  set repository(repository: IRepository<M>) {
    this._repository = repository;
  }

  async render(...args: unknown[]): Promise<any> {
    this.log
      .for(this.render)
      .info(`render for ${this.componentName} with ${JSON.stringify(args)}`);
  }

  async refresh(...args: unknown[]): Promise<any> {
    this.log.for(this.refresh).info(`Refresh called with args: ${args}`);
  }

  /**
   * Asynchronously initializes the component with the provided arguments.
   * This method sets the `initialized` property to `true` once the initialization is complete.
   *
   * @param args - A variable number of arguments of unknown types that can be used for initialization.
   * @returns A promise that resolves when the initialization is complete.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async initialize(...args: unknown[]): Promise<any> {
    this.initialized = true;
  }

  /**
   * Translates content based on the provided arguments.
   * Logs the translation request with the component name and arguments.
   *
   * @param args - A variable number of arguments used for translation.
   * @returns A promise that resolves with the translation result.
   */
  async translate(...args: unknown[]): Promise<any> {
    this.log
      .for(this.translate)
      .info(`translate for ${this.componentName} with ${JSON.stringify(args)}`);
  }

  async preview(...args: unknown[]): Promise<void> {
    this.log.for(this.preview).debug(`Preview called with args: ${args}`);
  }

  // async process(...args: unknown[]): Promise<any> {
  //   this.log.for(this.process).debug(`Process called with args: ${args}`);
  // }

  // async batchOperation(...args: unknown[]): Promise<any> {
  //   this.log
  //     .for(this.batchOperation)
  //     .debug(`BatchOperation called with args: ${args}`);
  // }

  /**
   * Submits data or performs an action associated with the component.
   *
   * @param args - A variable number of arguments of any type to be passed to the submit operation.
   * @returns A promise that resolves with the result of the submit operation.
   */
  async submit(...args: unknown[]): Promise<any> {
    this.log
      .for(this.submit)
      .info(`submit for ${this.componentName} with ${JSON.stringify(args)}`);
  }

  /**
   * @description Normalizes handler definitions into executable functions.
   * @summary A handler class is instantiated and its method named like the key becomes the registered
   * handler; when the class has no such member, `handle` is used. Plain functions are stored as is.
   * The registered functions are unbound: the render hook binds them to the component when it calls them.
   * @param handlers - Dictionary of handler names mapped to functions or handler constructors.
   * @param instance - Component that receives the resolved handlers.
   * @return The resolved handlers keyed by name.
   */
  protected parseHandlers(
    handlers: UIEventProperty,
    instance: DecafComponent<Model>
  ): UIEventProperty {
    const result: UIEventProperty = {};
    Object.entries(handlers).forEach(([key, fn]) => {
      result[key] = resolveHandler(key, fn as UIFunctionLike);
    });
    writeRegistry(instance.handlers, result);
    return result;
  }

  /**
   * @description Registers event callbacks on the component instance.
   * @summary Each value is a factory resolved by {@link resolveEvent}; the callbacks are written into
   * the `events` registry of the instance. A registry may be a plain record or a signal-like source.
   * @param events - Dictionary of event names mapped to function factories.
   * @param instance - Component that receives the resolved events.
   * @return The resolved events keyed by name.
   */
  protected parseEvents(
    events: UIEventProperty,
    instance: DecafComponent<Model>
  ): UIEventProperty {
    const result: UIEventProperty = {};
    Object.entries(events).forEach(([key, fn]) => {
      const handler = resolveEvent(key, fn as UIFunctionLike);
      if (handler) result[key] = handler;
    });
    writeRegistry(instance.events, result);
    return result;
  }
}
