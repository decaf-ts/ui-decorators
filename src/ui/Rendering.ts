import { InternalError, NotFoundError } from "@decaf-ts/db-decorators";
import {
  HTML5DateFormat,
  HTML5InputTypes,
  UIKeys,
  ValidatableByAttribute,
  ValidatableByType,
} from "./constants";
import {
  CrudOperationKeys,
  DecafSpinnerOptions,
  DecafToastOptions,
  FieldDefinition,
  FieldProperties,
  UIElementMetadata,
  UIListItemElementMetadata,
  UIListPropMetadata,
  UIModelMetadata,
  UIPropMetadata,
  IPagedComponentProperties,
  ResolvedFieldDefinition,
  UIVisibilityContext,
  UIVisibilityGate,
  UIVisibilityProps,
  UIVisibilityResolution,
  UIVisibilityWhen,
} from "./types";
import { RenderingError } from "./errors";
import { formatByType, generateUIModelID } from "./utils";
import {
  evaluateVisibility,
  getDecoratorVisibilityGates,
  getVisibilityConditions,
  getVisibilityGates,
  hasHiddenMetadata,
  PROPERTY_VISIBILITY_GATES_KEY,
  resolveAuthoredHidden,
  resolveTargetVisibility,
  resolveVisibility as resolveVisibilityForGates,
  resolveVisibilityProps,
} from "./visibility";
import { Constructor, Metadata } from "@decaf-ts/decoration";
import {
  Model,
  ModelConstructor,
  Primitives,
  ReservedModels,
  ValidationKeys,
  ValidationMetadata,
} from "@decaf-ts/decorator-validation";
import { IDecafModal } from "./interfaces/IDecafModal";
import { DecafComponent } from "./DecafComponent";

import { IDecafSpinner } from "./interfaces/IDecafSpinner";
import { IDecafRouter } from "./interfaces/IDecafRouter";
import { IDecafToast } from "./interfaces/IDecafToast";

/**
 * @description A single decorator metadata entry compiled for a UI property.
 * @summary Pairs the decorator metadata key with its stored props so a render
 * pass can iterate a stable, pre-sorted list without re-reading metadata.
 *
 * @interface CompiledPropertyEntry
 * @memberOf module:ui-decorators
 * @private
 */
interface CompiledPropertyEntry {
  /** @description Decorator metadata key (for example `@uielement`, `@uichild`, or `@uiprop`). */
  key: string;
  /** @description Decorator props stored for the property under that key. */
  props: any;
}

/**
 * @description Memoized rendering plan for a single decorated UI property.
 * @summary Holds the property's sorted decorator entries, validation metadata,
 * visibility gates, and lazily translated basic type for one metadata revision.
 *
 * @interface CompiledProperty
 * @memberOf module:ui-decorators
 * @private
 */
interface CompiledProperty {
  /** @description Decorated property name. */
  key: string;
  /** @description Sorted decorator entries applied to the property. */
  entries: CompiledPropertyEntry[];
  /** @description Validation metadata registered for the property, if any. */
  validation: Record<string, any> | undefined;
  /** @description Visibility gates declared for the property (decorator and explicit). */
  gates: UIVisibilityGate[];
  /** @description Dynamic value-driven conditions declared by `@showWhen` / `@hiddenWhen`. */
  conditions?: UIVisibilityWhen;
  /** @description Lazily resolved translated basic type cached for this metadata revision. */
  translatedType?: string;
}

/**
 * @description Memoized class-level rendering plan for a model constructor.
 * @summary Caches the class UI decorators and visibility gates, plus the lazily
 * compiled property plans, keyed by metadata revision, constructor name, and
 * prototype parent so subclassing and metadata changes invalidate the entry.
 *
 * @interface CompiledModel
 * @memberOf module:ui-decorators
 * @private
 */
interface CompiledModel {
  /** @description Metadata revision the cached plan was built from. */
  rev: number;
  /** @description Constructor name the cached plan was built for. */
  name: string;
  /** @description Prototype parent the cached plan was built for. */
  parent: unknown;
  /** @description Class-level UI decorators (`@uimodel`, `@uilistmodel`, `@uihandlers`, `@uilayout`). */
  decorators: any[];
  /** @description Class-level visibility gates. */
  gates: UIVisibilityGate[];
  /** @description Lazily compiled property plans; `null` when the model declares no UI properties. */
  properties?: CompiledProperty[] | null;
}

/**
 * @description Per-engine memoization of compiled model rendering plans.
 * @summary Keyed by rendering engine instance, then by model constructor. Plans
 * are invalidated when `Metadata.revision`, the constructor name, or the
 * prototype parent changes. Cached payloads are immutable by convention; render
 * passes clone values before mutating them.
 *
 * @private
 */
const compiledPlans = new WeakMap<
  object,
  WeakMap<Constructor, CompiledModel>
>();

/**
 * @description Reads the current decoration metadata revision.
 * @summary `Metadata.revision` increments whenever decoration metadata changes,
 * so caches keyed on this value discard plans built from an earlier revision.
 * Returns `NaN` when `Metadata.revision` is missing or non-finite, so cached
 * revisions never compare equal and every plan rebuilds (fail-safe).
 *
 * @returns {number} The current metadata revision, or `NaN` when unavailable or non-finite.
 * @function metadataRevision
 * @private
 */
function metadataRevision(): number {
  const revision = (
    Metadata as unknown as { readonly revision?: unknown }
  ).revision;
  return typeof revision === "number" && Number.isFinite(revision)
    ? revision
    : NaN;
}

/**
 * @description Creates a render-safe, cycle-safe clone of a definition value.
 * @summary Recursively copies arrays, dates, and plain objects so per-render
 * mutations (merged props, handlers, visibility) never leak into memoized
 * metadata payloads. `seen` records each source object's copy before recursing,
 * so cyclic references reuse the in-progress copy and never recurse infinitely.
 * Primitives, functions, and non-plain class instances (prototype other than
 * `Object.prototype` or `null`) are returned as-is and shared by reference.
 *
 * @template T Type of the value being cloned.
 * @param {T} value - Value to clone.
 * @param {WeakMap<object, unknown>} [seen] - Source-to-copy map used for cycle and shared-reference handling.
 * @returns {T} Cloned value, or the original value when it cannot be cloned.
 * @function cloneDefinitionValue
 * @private
 */
function cloneDefinitionValue<T>(
  value: T,
  seen: WeakMap<object, unknown> = new WeakMap<object, unknown>()
): T {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  const source = value as object;
  if (seen.has(source)) return seen.get(source) as T;
  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(source, copy);
    for (const item of value) copy.push(cloneDefinitionValue(item, seen));
    return copy as T;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  const copy: Record<string, unknown> = {};
  seen.set(source, copy);
  for (const key of Object.keys(value as Record<string, unknown>))
    copy[key] = cloneDefinitionValue(
      (value as Record<string, unknown>)[key],
      seen
    );
  return copy as T;
}

/**
 * @description Abstract class for rendering UI components based on model metadata.
 * @summary The RenderingEngine class provides a framework for converting model metadata into UI field definitions.
 * It handles the translation of model properties to UI elements, applies validation rules, and manages different rendering flavors.
 * This class is designed to be extended by specific rendering implementations.
 *
 * Class and property plans are memoized per metadata revision and read UI
 * metadata through the restored static `Model` helpers (`Model.uiModelOf`,
 * `Model.uiPropertiesOf`, `Model.uiDecorationOf`, `Model.uiTypeOf`,
 * `Model.renderedBy`, and related readers) rather than a separate free-reader
 * module. The `Model` static helpers are applied at import time.
 *
 * @template T The type of the rendering result, defaults to void
 * @template R The type of the field definition, defaults to FieldDefinition<T>
 *
 * @param {string} flavour - The flavor of the rendering engine.
 *
 * @class RenderingEngine
 */
/**
 * Represents the base abstraction for decaf rendering engines, handling engine registration,
 * initialization, model-to-field translation, and runtime rendering orchestration.
 * Implementations must provide initialization and rendering logic while leveraging the shared
 * metadata-driven conversion utilities supplied here.
 */
export abstract class RenderingEngine<T = void, R = FieldDefinition<T>> {
  /**
   * @description Cache for storing rendering engine instances or constructors.
   * @private
   * @static
   */
  private static cache: Record<
    string,
    | Constructor<RenderingEngine<unknown, unknown>>
    | RenderingEngine<unknown, unknown>
  > = {};

  /**
   * @description The currently active rendering engine.
   * @private
   * @static
   */
  private static current:
    | Constructor<RenderingEngine<unknown, unknown>>
    | RenderingEngine<unknown, unknown>;

  /**
   * Flag indicating whether the rendering engine has been initialized.
   */
  protected initialized: boolean = false;

  protected constructor(readonly flavour: string) {
    RenderingEngine.register(this);
  }

  /**
   * @description Returns the memoized class-level rendering plan for a model constructor.
   * @summary Compiles once per engine and constructor, caching the class
   * decorators and class visibility gates. The entry is rebuilt when
   * `Metadata.revision`, the constructor name, or the prototype parent changes.
   *
   * @param {Constructor} constructor - Model constructor to compile.
   * @returns {CompiledModel} The cached or freshly compiled class plan.
   * @private
   */
  private getCompiledModel(constructor: Constructor): CompiledModel {
    const rev = metadataRevision();
    let cache = compiledPlans.get(this as object);
    if (!cache) {
      cache = new WeakMap<Constructor, CompiledModel>();
      compiledPlans.set(this as object, cache);
    }
    const cached = cache.get(constructor);
    const parent = Object.getPrototypeOf(constructor);
    if (
      cached &&
      cached.rev === rev &&
      cached.name === constructor.name &&
      cached.parent === parent
    )
      return cached;
    const model: CompiledModel = {
      rev,
      name: constructor.name,
      parent,
      decorators: [
        Model.uiModelOf(constructor),
        Model.uiListModelOf(constructor),
        Model.uiHandlersFor(constructor),
        Model.uiLayoutOf(constructor),
      ].filter(Boolean),
      gates: [
        ...getDecoratorVisibilityGates(constructor),
        ...getVisibilityGates(constructor),
      ],
    };
    cache.set(constructor, model);
    return model;
  }

  /**
   * @description Returns the memoized property rendering plans for a model constructor.
   * @summary Compiles each decorated property once per metadata revision,
   * including its sorted decorator entries, validation metadata, visibility
   * gates, and lazily translated basic type. Models without UI properties cache
   * `null` and return `undefined`. A visibility gate on a property without a UI
   * definition still throws a {@link RenderingError}.
   *
   * @param {Constructor} constructor - Model constructor to compile.
   * @param {CompiledModel} model - Class plan that owns the property cache.
   * @returns {CompiledProperty[]|undefined} Compiled property plans, or `undefined` when none are decorated.
   * @throws {RenderingError} When a property has visibility metadata but no `@uielement` or `@uichild`.
   * @private
   */
  private getCompiledProperties(
    constructor: Constructor,
    model: CompiledModel
  ): CompiledProperty[] | undefined {
    if (model.properties !== undefined) return model.properties ?? undefined;
    const keys = Model.uiPropertiesOf(
      constructor as Constructor<Model>
    ) as (keyof Model)[] | undefined;
    if (!keys) {
      model.properties = null;
      return undefined;
    }
    const validations: Record<string, any> =
      Metadata.get(constructor, ValidationKeys.REFLECT) || {};
    model.properties = keys.map((key) => {
      const property = key as string;
      const decorators = Model.uiDecorationOf(
        constructor as Constructor<Model>,
        key
      );
      let type: any;
      try {
        type = Model.uiTypeOf(constructor as Constructor<Model>, key);
      } catch (e: unknown) {
        if (!(e instanceof NotFoundError)) throw e;
      }
      const explicitGates = getVisibilityGates(constructor, property);
      const conditions = getVisibilityConditions(constructor, property);
      if (
        (hasHiddenMetadata(constructor, property) ||
          explicitGates.length ||
          conditions) &&
        !type
      )
        throw new RenderingError(
          `No @uielement or @uichild found in "${property}". A visibility gate requires a UI definition.`
        );
      return {
        key: property,
        validation: validations[property],
        gates: [
          ...getDecoratorVisibilityGates(constructor, property),
          ...explicitGates,
        ],
        ...(conditions ? { conditions } : {}),
        entries: Object.entries(decorators)
          .map(([k, v]) => ({ key: k, props: v }))
          .sort((a) =>
            [UIKeys.ELEMENT, UIKeys.CHILD].includes(a.key) ? -1 : 1
          ),
      };
    });
    return model.properties;
  }

  abstract getModal<C extends DecafComponent<Model>>(
    component: Partial<C>,
    ...args: any[]
  ): Promise<IDecafModal>;

  abstract getToast(options: DecafToastOptions): Promise<IDecafToast>;

  abstract getSpinner(options: DecafSpinnerOptions): Promise<IDecafSpinner>;

  abstract router(): IDecafRouter;

  /**
   * @description Initializes the rendering engine.
   * @summary Abstract method to be implemented by subclasses for specific initialization logic.
   *
   * @param {...any[]} args - Any additional arguments needed for initialization.
   * @returns {Promise<void>} A promise that resolves when initialization is complete.
   *
   * @abstract
   */
  abstract initialize(...args: any[]): Promise<void>;

  /**
   * @description Translates between model types and HTML input types.
   * @summary Converts model data types to appropriate HTML input types and vice versa.
   *
   * @param {string} key - The key to translate.
   * @param {boolean} [toView=true] - Direction of translation (true for model to view, false for view to model).
   * @returns {string} The translated type.
   */
  translate(key: string, toView: boolean = true): string {
    if (toView) {
      switch (key) {
        case ReservedModels.STRING.name.toLowerCase():
          return HTML5InputTypes.TEXT;
        case ReservedModels.NUMBER.name.toLowerCase():
        case ReservedModels.BIGINT.name.toLowerCase():
          return HTML5InputTypes.NUMBER;
        case ReservedModels.BOOLEAN.name.toLowerCase():
          return HTML5InputTypes.CHECKBOX;
        case ReservedModels.DATE.name.toLowerCase():
          return HTML5InputTypes.DATE;
      }
    } else {
      switch (key) {
        case HTML5InputTypes.SELECT:
        case HTML5InputTypes.TEXT:
        case HTML5InputTypes.EMAIL:
        case HTML5InputTypes.COLOR:
        case HTML5InputTypes.PASSWORD:
        case HTML5InputTypes.TEL:
        case HTML5InputTypes.URL:
        case HTML5InputTypes.SEARCH:
        case HTML5InputTypes.HIDDEN:
        case HTML5InputTypes.TEXTAREA:
        case HTML5InputTypes.RADIO:
          return ReservedModels.STRING.name.toLowerCase();
        case HTML5InputTypes.NUMBER:
          return ReservedModels.NUMBER.name.toLowerCase();
        case HTML5InputTypes.CHECKBOX:
          return ReservedModels.BOOLEAN.name.toLowerCase();
        case HTML5InputTypes.DATE:
        case HTML5InputTypes.MONTH:
        case HTML5InputTypes.DATETIME_LOCAL:
          return ReservedModels.DATE.name.toLowerCase();
        case HTML5InputTypes.WEEK:
        case HTML5InputTypes.TIME:
          return ReservedModels.STRING.name.toLowerCase();
      }
    }
    return key;
  }

  private sortChildrenByOrder<C extends FieldDefinition<any>>(
    children: C[] = []
  ): C[] {
    return children.sort((a, b) => {
      const aOrder = a.props?.order ?? 0;
      const bOrder = b.props?.order ?? 0;
      const weight = (v: number | string) =>
        v === UIKeys.FIRST
          ? 0
          : typeof v === Primitives.NUMBER
            ? 1
            : v === UIKeys.LAST
              ? //TODO: review this
                children.length + children.indexOf(b)
              : 1;

      const aWeight = weight(aOrder);
      const bWeight = weight(bOrder);
      if (aWeight !== bWeight) {
        return aWeight - bWeight;
      }

      if (
        aWeight === 1 &&
        typeof aOrder === Primitives.NUMBER &&
        typeof bOrder === Primitives.NUMBER
      ) {
        return aOrder - bOrder;
      }
      return 0;
    });
  }

  /**
   * @description Checks if a validation key represents a custom validator (i.e., not a built-in validation or UI key).
   * @summary Determines whether the provided key corresponds to a user-defined validator by excluding all built-in ValidationKeys and UIKeys.
   *
   * @param {string} key - The validation key to check.
   * @returns {boolean} True if the key is a custom validator, false otherwise.
   * @returns {boolean} True if the key is not a built-in validation key or UI key (i.e. is custom), false otherwise.
   */
  protected isCustomValidator(key: string): boolean {
    return (
      !Object.values(ValidationKeys).includes(
        key as (typeof ValidationKeys)[keyof typeof ValidationKeys]
      ) && !Object.values(UIKeys).includes(key)
    );
  }

  /**
   * @description Checks if a type is validatable by its nature.
   * @summary Determines if a given UI key represents a type that is inherently validatable.
   *
   * @param {string} key - The UI key to check.
   * @returns {boolean} True if the type is validatable, false otherwise.
   */
  protected isValidatableByType(key: string): boolean {
    return Object.keys(ValidatableByType).includes(key);
  }

  /**
   * @description Checks if a type is validatable by attribute.
   * @summary Determines if a given UI key represents a validation that can be applied as an attribute.
   *
   * @param {string} key - The UI key to check.
   * @returns {boolean} True if the type is validatable by attribute, false otherwise.
   */
  protected isValidatableByAttribute(key: string): boolean {
    return Object.keys(ValidatableByAttribute).includes(key);
  }

  /**
   * @description Converts validation metadata to an attribute value.
   * @summary Transforms validation metadata into a value suitable for use as an HTML attribute.
   *
   * @param {string} key - The validation key.
   * @param {ValidationMetadata} value - The validation metadata.
   * @returns {string | number | boolean} The converted attribute value.
   * @throws {Error} If the given key is not validatable by attribute.
   */
  protected toAttributeValue(
    key: string,
    value: ValidationMetadata
  ): string | number | boolean {
    if (!Object.keys(ValidatableByAttribute).includes(key))
      throw new Error(
        `Invalid attribute key "${key}". Expected one of: ${Object.keys(ValidatableByAttribute).join(", ")}.`
      );

    return key === UIKeys.REQUIRED ? true : value[key];
  }

  protected visibilityContext(
    target: object,
    globalProps: Record<string, unknown>
  ): UIVisibilityContext {
    const namespaces = new Set<string>(
      [
        ...(Array.isArray(globalProps?.namespaces)
          ? (globalProps.namespaces as string[])
          : []),
        ...(typeof globalProps?.namespace === "string"
          ? [globalProps.namespace as string]
          : []),
      ].filter(Boolean) as string[]
    );
    return {
      target,
      operation: globalProps?.operation as CrudOperationKeys | undefined,
      namespace:
        typeof globalProps?.namespace === "string"
          ? (globalProps.namespace as string)
          : undefined,
      namespaces,
      globalProps,
      evaluateFlag:
        typeof globalProps?.evaluateFlag === "function"
          ? (globalProps.evaluateFlag as UIVisibilityContext["evaluateFlag"])
          : undefined,
    };
  }

  /**
   * @description Default visibility predicate delegating to metadata gate evaluation.
   * @summary Overridable hook kept for subclasses. `toFieldDefinition` checks
   * whether `isVisible` or {@link resolveVisibility} is overridden; when either is,
   * class, property, and nested child-class visibility are routed through
   * `this.resolveVisibility` instead of the memoized compiled gates.
   *
   * @param {object} target - Model constructor or instance owning the visibility metadata.
   * @param {string|undefined} property - Property name, or `undefined` for class-level visibility.
   * @param {UIVisibilityContext} context - Render context carrying operation, namespaces, and globals.
   * @returns {boolean} `true` when the target is visible in the given context.
   * @protected
   */
  protected isVisible(
    target: object,
    property: string | undefined,
    context: UIVisibilityContext
  ): boolean {
    return evaluateVisibility(target, property, context);
  }

  /**
   * @description Default visibility resolution delegating to metadata gate evaluation.
   * @summary Overridable hook kept for subclasses. When a subclass overrides this
   * method (or {@link isVisible}), `toFieldDefinition` bypasses the compiled gate
   * plan and calls this hook for class, property, and nested child-class
   * visibility on every render pass, including cached plans.
   *
   * @param {object} target - Model constructor or instance owning the visibility metadata.
   * @param {string|undefined} property - Property name, or `undefined` for class-level visibility.
   * @param {UIVisibilityContext} context - Render context carrying operation, namespaces, and globals.
   * @returns {UIVisibilityResolution} Gate resolution for the target in this context.
   * @protected
   */
  protected resolveVisibility(
    target: object,
    property: string | undefined,
    context: UIVisibilityContext
  ): UIVisibilityResolution {
    return resolveTargetVisibility(target, property, context);
  }

  /**
   * @description Computes the single visibility payload once.
   * @summary Combines the gate resolution with the authored `hidden` value,
   * resolving a mapper function exactly once for this render pass. The engine
   * stores only the resulting boolean at `props.visibility.hidden`; the authored
   * value is left untouched and no consumer re-evaluates it.
   *
   * @param {UIVisibilityResolution} resolution - Gate resolution for the
   * current render context.
   * @param {unknown} authoredHidden - The authored `props.hidden` value.
   * @param {UIVisibilityContext} context - The full render context.
   * @returns {UIVisibilityProps} The resolved `{ hidden: boolean }` payload.
   * @protected
   */
  protected visibilityFor(
    resolution: UIVisibilityResolution,
    authoredHidden: unknown,
    context: UIVisibilityContext
  ): UIVisibilityProps {
    return resolveVisibilityProps(
      resolution,
      resolveAuthoredHidden(authoredHidden, context)
    );
  }

  /**
   * @description Converts a model to a resolved field definition.
   * @summary Processes a model instance, extracting UI-related metadata and validation rules to create a field definition.
   * Static metadata-derived plans (class decorators, property decorator entries,
   * validation metadata, visibility gates, and translated basic types) are
   * memoized per engine and model constructor and invalidated by
   * `Metadata.revision`, constructor name, and prototype parent. Visibility is
   * resolved from those compiled gates unless a subclass overrides
   * {@link resolveVisibility} or {@link isVisible}, in which case class, property,
   * and nested child-class visibility route through `this.resolveVisibility`.
   * Per-render materialization still evaluates authored hidden, merges current
   * global props and handlers, formats values, recurses into `@uichild` models,
   * and clones cached payloads (cycle-safe via {@link cloneDefinitionValue})
   * before mutation.
   * The returned definition carries a fully resolved, boolean
   * {@link UIVisibilityProps} at `props.visibility`, written exactly once for
   * this render pass from the gate resolution and the authored `hidden` input.
   * The authored input is stripped from engine output. Consumers read
   * `props.visibility.hidden` and never re-evaluate the authored value.
   *
   * @template M Type extending Model
   * @template T Type referencing the specific Rendering engine field properties/inputs
   * @param {M} model - The model instance to convert.
   * @param {Record<string, unknown>} [globalProps={}] - Global properties to apply to all child elements.
   * @param {boolean} [generateId=true] - Flag indicating whether to populate the rendererId property.
   * @returns {ResolvedFieldDefinition<T>} A field definition whose `props.visibility.hidden` is resolved for this render context.
   * @throws {RenderingError} If no UI definitions are set for the model or if there are invalid decorators.
   *
   * @mermaid
   * sequenceDiagram
   *  autonumber
   *  participant C as Client
   *  participant RE as RenderingEngine
   *  participant G as Compiled Plan Cache
   *  participant R as Reflection
   *  participant M as Model
   *  C->>RE: toFieldDefinition(model, globalProps)
   *  activate RE
   *  RE->>G: getCompiledModel(constructor)
   *  activate G
   *  alt revision, name, and parent match
   *    G-->>RE: cached class decorators and gates
   *  else miss or metadata revision changed
   *    G->>R: read class decorators and visibility gates
   *    activate R
   *    R-->>G: decorators and gates
   *    deactivate R
   *    G-->>RE: compiled class plan
   *  end
   *  deactivate G
   *  RE->>G: getCompiledProperties(constructor, compiled)
   *  activate G
   *  alt property plans cached for this revision
   *    G-->>RE: compiled property entries and gates
   *  else not yet compiled
   *    G->>R: read property decorators, types, and validation
   *    activate R
   *    R-->>G: property metadata
   *    deactivate R
   *    G-->>RE: compiled property plans
   *  end
   *  deactivate G
   *  loop For each visible property
   *    RE->>M: read decorated property value
   *    activate M
   *    M-->>RE: value
   *    deactivate M
   *    RE->>RE: Materialize cloned props, validation, and visibility
   *  end
   *  RE->>RE: Resolve visibility once into props.visibility.hidden
   *  RE-->>C: ResolvedFieldDefinition<T>
   *  deactivate RE
   */
  protected toFieldDefinition<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {},
    generateId: boolean = true
  ): ResolvedFieldDefinition<T> {
    const { inheritProps, ...globalPropsWithoutInherits } = globalProps;
    globalProps = globalPropsWithoutInherits;

    const constructor = model.constructor as Constructor<M>;
    const compiled = this.getCompiledModel(constructor);
    const classDecorators = compiled.decorators;

    if (!classDecorators.length)
      throw new RenderingError(
        `No ui definitions set for model ${model.constructor.name}. Did you use @uimodel?`
      );

    const classDecorator = Object.assign(
      {},
      ...classDecorators,
      inheritProps ? cloneDefinitionValue(inheritProps) : {} // override tag and properties when it is a component that should inherit properties from its parent.
    );
    const { tag, props, item, handlers } = classDecorator;

    const visibilityContext = this.visibilityContext(
      model.constructor as object,
      globalProps
    );
    const basePrototype = RenderingEngine.prototype as unknown as Record<
      string,
      unknown
    >;
    const visibilityHookOverridden =
      (this.resolveVisibility as unknown) !== basePrototype["resolveVisibility"] ||
      (this.isVisible as unknown) !== basePrototype["isVisible"];

    const classVisibility = visibilityHookOverridden
      ? this.resolveVisibility(
          model.constructor as object,
          undefined,
          visibilityContext
        )
      : resolveVisibilityForGates(compiled.gates, visibilityContext);

    if (!classVisibility.renderSatisfied) {
      const stubVisibility = this.visibilityFor(
        classVisibility,
        (props as Record<string, unknown> | undefined)?.hidden,
        visibilityContext
      );
      const stubProps = Object.assign(
        {},
        props ? cloneDefinitionValue(props) : props,
        globalProps,
        {
          handlers: handlers ? cloneDefinitionValue(handlers) : {},
          visibility: stubVisibility,
        }
      ) as T & FieldProperties & { visibility: UIVisibilityProps };
      // Authored `hidden` is an input, never part of engine output.
      delete (stubProps as Record<string, unknown>)["hidden"];
      return {
        tag,
        props: stubProps,
        renderSatisfied: false,
      } as ResolvedFieldDefinition<T>;
    }

    const uiDecorators = this.getCompiledProperties(constructor, compiled);
    let children: ResolvedFieldDefinition<any>[] | undefined;
    let childProps: Record<string, any> = item?.props
      ? cloneDefinitionValue(item.props)
      : {};
    let mapper: Record<string, any> = {};
    const getPath = (parent: string | undefined, prop: string) => {
      return parent ? [parent, prop].join(".") : prop;
    };

    if (uiDecorators) {
      for (const property of uiDecorators) {
        const key = property.key as keyof M;
        const fieldVisibility = visibilityHookOverridden
          ? this.resolveVisibility(
              constructor as object,
              property.key,
              visibilityContext
            )
          : resolveVisibilityForGates(property.gates, visibilityContext);
        if (!fieldVisibility.renderSatisfied) {
          continue;
        }
        const hideDenied = !fieldVisibility.hideSatisfied;
        property.entries.forEach((dec) => {
          switch (dec.key) {
            case UIKeys.PROP: {
              childProps[key as any] = cloneDefinitionValue(
                dec.props as UIPropMetadata
              );
              break;
            }
            case UIKeys.CHILD: {
              const modelName =
                (dec.props as UIModelMetadata)?.props?.name || (key as string);
              try {
                const isPropertyModel =
                  Boolean(Model.get(modelName)) ||
                  Model.isPropertyModel(model, modelName);
                if (!isPropertyModel)
                  throw new RenderingError(
                    `Child "${modelName as string}" must be a model.`
                  );
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
              } catch (e: unknown) {
                throw new RenderingError(
                  `Child "${modelName as string}" must be a model.`
                );
              }

              let Clazz;
              const submodel = (model as Record<string, any>)[
                key as any
              ] as Model;
              const constructable =
                typeof submodel === "object" &&
                submodel !== null &&
                !Array.isArray(submodel);
              // create instance if undefined
              if (!constructable) {
                const clazzName = (
                  (dec.props as any).props as Record<string, any>
                )?.name as string;
                Clazz = new (Model.get(clazzName) as ModelConstructor<Model>)();
              }

              const childInstance = submodel || Clazz;
              const childConstructor = childInstance?.constructor;
              const childVisibilityContext = {
                ...visibilityContext,
                target: childConstructor as object,
              };
              if (
                childConstructor &&
                !(visibilityHookOverridden
                  ? this.resolveVisibility(
                      childConstructor as object,
                      undefined,
                      childVisibilityContext
                    )
                  : resolveVisibilityForGates(
                      this.getCompiledModel(
                        childConstructor as Constructor
                      ).gates,
                      childVisibilityContext
                    )
                ).renderSatisfied
              ) {
                return;
              }

              children = children || [];
              const childrenGlobalProps = Object.assign(
                {},
                globalProps || {},
                { model: Clazz },
                {
                  inheritProps: dec.props as UIModelMetadata,
                  childOf: getPath(
                    globalProps?.childOf as string,
                    key as string
                  ),
                }
              );
              const childDefinition = this.toFieldDefinition(
                submodel || Clazz, // Must avoid undefined values — an instance is required to retrieve properties.
                childrenGlobalProps,
                false
              );
              const { inheritProps } = childrenGlobalProps;
              const resolvedHidden =
                hideDenied || childDefinition.props.visibility.hidden;
              const mergedProps = {
                ...childDefinition.props,
                ...(inheritProps?.props
                  ? cloneDefinitionValue(inheritProps.props)
                  : {}),
                visibility: {
                  hidden: resolvedHidden,
                  ...(property.conditions
                    ? { when: cloneDefinitionValue(property.conditions) }
                    : {}),
                },
              };
              // Authored `hidden` is an input, never part of engine output.
              delete (mergedProps as Record<string, unknown>)["hidden"];
              childDefinition.props = mergedProps;
              children.push(childDefinition);
              break;
            }
            case UIKeys.UILISTPROP: {
              mapper = mapper || {};
              const decProps = dec.props as UIListPropMetadata;
              if (decProps.name)
                mapper[decProps.name] =
                  typeof decProps?.props === "object" &&
                  UIKeys.SEQUENCE in decProps.props
                    ? cloneDefinitionValue(decProps.props)
                    : key;

              const listProps = classDecorator.props?.item;
              const itemProps = item?.props;
              const props = Object.assign(
                {},
                listProps ? cloneDefinitionValue(listProps) : {},
                itemProps ? cloneDefinitionValue(itemProps) : {},
                decProps?.props ? cloneDefinitionValue(decProps.props) : {},
                globalProps
              );
              childProps = {
                tag: item?.tag || props.render || "",
                props: Object.assign({}, childProps?.props, { mapper }, props),
              };

              break;
            }
            case UIKeys.EVENTS:
            case UIKeys.HIDDEN:
            case UIKeys.HIDE_FOR:
            case UIKeys.SHOW_FOR:
            case UIKeys.PAGE:
            case UIKeys.ORDER:
            case UIKeys.UILAYOUTPROP:
            case UIKeys.ELEMENT: {
              children = children || [];
              const uiProps: UIElementMetadata = dec.props as UIElementMetadata;
              const visibilityProps =
                dec.key === UIKeys.HIDE_FOR
                  ? { hideFor: cloneDefinitionValue(dec.props as string[]) }
                  : dec.key === UIKeys.SHOW_FOR
                    ? { showFor: cloneDefinitionValue(dec.props as string[]) }
                    : {};
              const elementProps = uiProps.props;
              const props = Object.assign(
                {},
                childProps?.props,
                elementProps ? cloneDefinitionValue(elementProps) : {},
                visibilityProps,
                elementProps?.name
                  ? {
                      path: getPath(
                        globalProps?.childOf as string,
                        elementProps.name
                      ),
                      childOf: undefined, // The childOf prop is passed by globalProps when it is a nested prop
                    }
                  : {},
                globalProps,
                { name: elementProps?.name || key }
              );

              if (dec.key === UIKeys.ELEMENT) {
                const elementVisibility = this.visibilityFor(
                  fieldVisibility,
                  (props as FieldProperties).hidden,
                  visibilityContext
                );
                const resolvedVisibility: UIVisibilityProps = property.conditions
                  ? {
                      ...elementVisibility,
                      when: cloneDefinitionValue(property.conditions),
                    }
                  : elementVisibility;
                // Authored `hidden` is resolved once into
                // `visibility` and never emitted.
                delete (props as Record<string, unknown>)["hidden"];
                const childDefinition: ResolvedFieldDefinition<
                  Record<string, any>
                > = {
                  tag: uiProps.tag || childProps?.tag || tag || "",
                  // Keep the same `props` reference: the validation loop below
                  // (e.g. custom validators) writes into it.
                  props: Object.assign(props, {
                    visibility: resolvedVisibility,
                  }),
                };
                if (property.validation) {
                  for (const [vKey, vProps] of Object.entries(
                    property.validation
                  )) {
                    if (this.isValidatableByAttribute(vKey)) {
                      childDefinition.props[this.translate(vKey)] =
                        cloneDefinitionValue(
                          this.toAttributeValue(
                            vKey,
                            vProps as ValidationMetadata
                          )
                        );
                      continue;
                    }
                    if (this.isValidatableByType(vKey)) {
                      if (vKey === HTML5InputTypes.DATE) {
                        childDefinition.props[UIKeys.FORMAT] =
                          (vProps as ValidationMetadata)?.format ||
                          HTML5DateFormat;
                      }
                      childDefinition.props[UIKeys.TYPE] = vKey;
                      continue;
                    }
                    if (this.isCustomValidator(vKey)) {
                      props[UIKeys.SUB_TYPE] = vKey;
                      if ((vProps as ValidationMetadata)?.message) {
                        props[UIKeys.VALIDATION_MESSAGE] = cloneDefinitionValue(
                          (vProps as ValidationMetadata).message
                        );
                      }
                    }
                  }
                }

                if (!childDefinition.props[UIKeys.TYPE]) {
                  if (property.translatedType === undefined) {
                    const basicType = Metadata.type(
                      constructor as Constructor,
                      property.key
                    ).name;
                    property.translatedType = this.translate(
                      basicType.toLowerCase(),
                      true
                    );
                  }
                  childDefinition.props[UIKeys.TYPE] = property.translatedType;
                }

                childDefinition.props.value = formatByType(
                  childDefinition.props[UIKeys.TYPE],
                  model[key as keyof M],
                  childDefinition.props[UIKeys.FORMAT]
                );
                children.push(childDefinition);
              } else {
              const child = children.find(
                (c) =>
                  c.props?.name === key ||
                  ([UIKeys.UILAYOUTPROP, UIKeys.PAGE, UIKeys.EVENTS].includes(
                    dec.key
                  ) &&
                    (c.props?.childOf === key ||
                      c.props?.childOf?.endsWith(`.${key as string}`)))
              );
              if (child) {
                  if (
                    dec.key === UIKeys.HIDE_FOR ||
                    dec.key === UIKeys.SHOW_FOR
                  ) {
                    child.props = Object.assign({}, child.props, visibilityProps);
                  } else if (dec.key !== UIKeys.UILAYOUTPROP) {
                    child.props = Object.assign({}, child.props, {
                      [dec.key]: cloneDefinitionValue(uiProps),
                    });
                    // Authored `hidden` metadata is resolved once into
                    // `visibility` and never emitted.
                    if (dec.key === UIKeys.HIDDEN)
                      delete (child.props as Record<string, unknown>)["hidden"];
                  } else {
                    const { row, col, props } = cloneDefinitionValue(
                      dec.props as any
                    );
                    child.props = Object.assign(
                      {},
                      props || {},
                      child.props,
                      row,
                      col
                    );
                  }
                }
              }
              break;
            }
            case PROPERTY_VISIBILITY_GATES_KEY:
            case UIKeys.SHOW_WHEN:
            case UIKeys.HIDDEN_WHEN:
              break;
            default:
              throw new RenderingError(`Invalid key: ${dec.key}`);
          }
        });
      }
    }

    globalProps = Object.assign(
      {},
      props ? cloneDefinitionValue(props) : props,
      globalProps,
      {
        handlers: handlers ? cloneDefinitionValue(handlers) : {},
      }
    );

    children = this.sortChildrenByOrder(children);

    const rootVisibility = this.visibilityFor(
      classVisibility,
      (globalProps as Record<string, unknown>).hidden,
      visibilityContext
    );
    // Authored `hidden` is resolved once into `visibility` and
    // never emitted.
    delete (globalProps as Record<string, unknown>)["hidden"];
    globalProps = Object.assign({}, globalProps, {
      visibility: rootVisibility,
    });

    const result: ResolvedFieldDefinition<T> = {
      tag: tag,
      item: childProps as UIListItemElementMetadata,
      props: globalProps as T &
        FieldProperties &
        IPagedComponentProperties & { visibility: UIVisibilityProps },
      children: children?.length ? children : undefined,
      renderSatisfied: classVisibility.renderSatisfied,
    };

    if (generateId) result.rendererId = generateUIModelID(model);
    return result;
  }

  /**
   * @description Renders a model with global properties and additional arguments.
   * @summary Abstract method to be implemented by subclasses to define specific rendering behavior.
   *
   * @template M Type extending Model
   * @template R Rendering engine implementation specific output type
   * @param {M} model - The model to be rendered.
   * @param {Record<string, unknown>} globalProps - Global properties to be applied to all elements during rendering.
   * @param {...any[]} args - Additional arguments that may be required for specific rendering implementations.
   * @returns {R} The rendered result, type depends on the specific implementation.
   *
   * @abstract
   */
  abstract render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown>,
    ...args: any[]
  ): R;

  /**
   * @description Registers a rendering engine instance.
   * @summary Adds a rendering engine to the static cache and sets it as the current engine.
   *
   * @param {RenderingEngine<unknown, unknown>} engine - The rendering engine to register.
   * @throws {InternalError} If an engine with the same flavor already exists.
   *
   * @static
   */
  static register(engine: RenderingEngine<unknown, unknown>) {
    if (engine.flavour in this.cache)
      throw new InternalError(
        `Rendering engine under ${engine.flavour} already exists`
      );
    this.cache[engine.flavour] = engine;
    this.current = engine;
  }

  /**
   * @description Retrieves or initializes a rendering engine.
   * @summary Gets an existing engine instance or creates and initializes a new one if given a constructor.
   *
   * @template O The type of the rendering engine output
   * @param {Constructor<RenderingEngine<O>> | RenderingEngine<O>} obj - The engine instance or constructor.
   * @returns {RenderingEngine<O>} The initialized rendering engine.
   *
   * @private
   * @static
   */
  private static getOrBoot<O>(
    obj: Constructor<RenderingEngine<O>> | RenderingEngine<O>
  ): RenderingEngine<O> {
    if (obj instanceof RenderingEngine) return obj as RenderingEngine<O>;
    const engine: RenderingEngine<O> = new obj();
    engine.initialize(); // make the booting async. use the initialized flag to control it
    return engine as RenderingEngine<O>;
  }

  /**
   * @description Retrieves a rendering engine by flavor.
   * @summary Gets the current rendering engine or a specific one by flavor.
   *
   * @template O The type of the rendering engine output
   * @param {string} [flavour] - The flavor of the rendering engine to retrieve.
   * @returns {RenderingEngine<O>} The requested rendering engine.
   * @throws {InternalError} If the requested flavor does not exist.
   *
   * @static
   */
  static get<O>(flavour?: string): RenderingEngine<O> {
    if (!flavour)
      return this.getOrBoot<O>(
        this.current as Constructor<RenderingEngine<O>> | RenderingEngine<O>
      );
    if (!(flavour in this.cache))
      throw new InternalError(
        `Rendering engine under ${flavour} does not exist`
      );
    return this.getOrBoot<O>(
      this.cache[flavour] as
        | Constructor<RenderingEngine<O>>
        | RenderingEngine<O>
    );
  }

  /**
   * @description Renders a model using the appropriate rendering engine.
   * @summary Determines the correct rendering engine for a model and invokes its render method.
   *
   * @template M Type extending Model
   * @param {M} model - The model to render.
   * @param {...any[]} args - Additional arguments to pass to the render method.
   * @returns {any} The result of the rendering process.
   * @throws {InternalError} If no registered model is found.
   *
   * @static
   */
  static render<M extends Model>(model: M, ...args: any[]): any {
    const constructor =
      Model.get(model.constructor.name) || Model.fromObject(model);
    if (!constructor) throw new InternalError("No model registered found");
    const flavour = Model.renderedBy(model.constructor as Constructor<M>);

    // @ts-expect-error for the var args type check
    return RenderingEngine.get(flavour).render(model, ...args);
  }
}
//
// Decoration.for(DBKeys.ID)
//   .extend({
//     decorator: function pk(options: { generated: boolean }) {
//       return function innerPk(target: object, propertyKey?: any) {
//         if (options.generated)
//           hideOn(OperationKeys.CREATE, OperationKeys.UPDATE)(
//             target,
//             propertyKey
//           );
//       };
//     },
//   })
//   .apply();
//
// Decoration.for(DBKeys.TIMESTAMP)
//   .extend({
//     decorator: function timestamp(ops: OperationKeys[]) {
//       return hideOn(...(ops as any[]));
//     },
//   })
//   .apply();
//
// Decoration.for(DBKeys.COMPOSED)
//   .extend({
//     decorator: function composed() {
//       return hideOn(OperationKeys.CREATE, OperationKeys.UPDATE);
//     },
//   })
//   .apply();
//
// Decoration.for("createdBy")
//   .extend({
//     decorator: function createdBy() {
//       return hideOn(OperationKeys.CREATE, OperationKeys.UPDATE);
//     },
//   })
//   .apply();
//
// Decoration.for("updatedBy")
//   .extend({
//     decorator: function createdBy() {
//       return hideOn(OperationKeys.CREATE, OperationKeys.UPDATE);
//     },
//   })
//   .apply();
