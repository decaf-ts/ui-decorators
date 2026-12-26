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
  UIClassMetadata,
  UIElementMetadata,
  UIListItemElementMetadata,
  UIListPropMetadata,
  UIModelMetadata,
  UIPropMetadata,
  IPagedComponentProperties,
  ResolvedFieldDefinition,
  UIVisibilityContext,
  UIVisibilityProps,
  UIVisibilityResolution,
} from "./types";
import { RenderingError } from "./errors";
import { formatByType, generateUIModelID } from "./utils";
import {
  evaluateVisibility,
  getVisibilityGates,
  hasHiddenMetadata,
  PROPERTY_VISIBILITY_GATES_KEY,
  resolveAuthoredHidden,
  resolveTargetVisibility,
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
import {
  renderedByOf,
  uiDecorationOf,
  uiHandlersFor,
  uiLayoutOf,
  uiListModelOf,
  uiModelOf,
  uiPropertiesOf,
  uiTypeOf,
} from "../model/introspection";

/**
 * @description Abstract class for rendering UI components based on model metadata.
 * @summary The RenderingEngine class provides a framework for converting model metadata into UI field definitions.
 * It handles the translation of model properties to UI elements, applies validation rules, and manages different rendering flavors.
 * This class is designed to be extended by specific rendering implementations.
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
    console.log(`decaf's ${flavour} rendering engine loaded`);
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
        case HTML5InputTypes.DATETIME_LOCAL:
        case HTML5InputTypes.TIME:
          return ReservedModels.DATE.name.toLowerCase();
      }
    }
    return key;
  }

  /**
   * @description Retrieves class decorator metadata for a model instance
   * @summary Extracts UI-related class decorators from a model and returns them as an array
   * This method collects metadata from various UI class decorators including @uimodel,
   * @uilistmodel, @uihandlers, and @uilayout applied to the model class.
   *
   * @template M Type extending Model
   * @param {M} model - The model instance to extract metadata from
   * @returns {UIClassMetadata[]} Array of UI class metadata objects
   *
   * @private
   */
  private getClassDecoratorsMetadata<M extends Model>(
    model: M
  ): UIClassMetadata[] {
    return [
      uiModelOf(model.constructor as Constructor<M>),
      uiListModelOf(model.constructor as Constructor<M>),
      uiHandlersFor(model.constructor as Constructor<M>),
      uiLayoutOf(model.constructor as Constructor<M>),
    ].filter(Boolean) as UIClassMetadata[];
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

  protected isVisible(
    target: object,
    property: string | undefined,
    context: UIVisibilityContext
  ): boolean {
    return evaluateVisibility(target, property, context);
  }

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
   *  participant R as Reflection
   *  participant M as Model
   *  C->>RE: toFieldDefinition(model, globalProps)
   *  activate RE
   *  RE->>R: getMetadata(UIKeys.UIMODEL, model.constructor)
   *  activate R
   *  R-->>RE: UIModelMetadata
   *  deactivate R
   *  RE->>R: getAllPropertyDecorators(model, UIKeys.REFLECT)
   *  activate R
   *  R-->>RE: Record<string, DecoratorMetadata[]>
   *  deactivate R
   *  RE->>R: getAllPropertyDecorators(model, ValidationKeys.REFLECT)
   *  activate R
   *  R-->>RE: Record<string, DecoratorMetadata<ValidationMetadata>[]>
   *  deactivate R
   *  loop For each property
   *    RE->>M: read decorated property value
   *    activate M
   *    M-->>RE: value
   *    deactivate M
   *    RE->>RE: Process UI decorators
   *    RE->>RE: Apply validation rules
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

    const classDecorators = this.getClassDecoratorsMetadata<M>(model);

    if (!classDecorators.length)
      throw new RenderingError(
        `No ui definitions set for model ${model.constructor.name}. Did you use @uimodel?`
      );

    const classDecorator = Object.assign(
      {},
      ...classDecorators,
      inheritProps ? inheritProps : {} // override tag and properties when it is a component that should inherit properties from its parent.
    );
    const { tag, props, item, handlers } = classDecorator;

    const visibilityContext = this.visibilityContext(
      model.constructor as object,
      globalProps
    );

    const classVisibility = this.resolveVisibility(
      model.constructor as object,
      undefined,
      visibilityContext
    );

    if (!classVisibility.renderSatisfied) {
      const stubVisibility = this.visibilityFor(
        classVisibility,
        (props as Record<string, unknown> | undefined)?.hidden,
        visibilityContext
      );
      const stubProps = Object.assign({}, props, globalProps, {
        handlers: handlers || {},
        visibility: stubVisibility,
      }) as T & FieldProperties & { visibility: UIVisibilityProps };
      // Authored `hidden` is an input, never part of engine output.
      delete (stubProps as Record<string, unknown>)["hidden"];
      return {
        tag,
        props: stubProps,
        renderSatisfied: false,
      } as ResolvedFieldDefinition<T>;
    }

    const uiDecorators = uiPropertiesOf(
      model.constructor as Constructor<M>
    ) as (keyof M)[];

    // const uiDecorators: Record<string, DecoratorMetadata[]> =
    //   Reflection.getAllPropertyDecorators(model, UIKeys.REFLECT) as Record<
    //     string,
    //     DecoratorMetadata[]
    //   >;
    let children: ResolvedFieldDefinition<any>[] | undefined;
    let childProps: Record<string, any> = item?.props || {};
    let mapper: Record<string, any> = {};
    const getPath = (parent: string | undefined, prop: string) => {
      return parent ? [parent, prop].join(".") : prop;
    };

    if (uiDecorators) {
      const validationDecorators: Record<string, any> =
        Metadata.get(
          model.constructor as Constructor,
          ValidationKeys.REFLECT
        ) || {};
      // const validationDecorators: Record<
      //   string,
      //   DecoratorMetadata<ValidationMetadata>[]
      // > = Reflection.getAllPropertyDecorators(
      //   model,
      //   ValidationKeys.REFLECT
      // ) as Record<string, DecoratorMetadata<ValidationMetadata>[]>;
      for (const key of uiDecorators) {
        const decs = uiDecorationOf(
          model.constructor as Constructor<M>,
          key
        );
        let type: any;
        try {
          type = uiTypeOf(model.constructor as Constructor<M>, key);
        } catch (e: unknown) {
          if (!(e instanceof NotFoundError)) throw e;
        }
        // const types = Object.values(decs).filter(({ key }) =>
        //   [UIKeys.PROP, UIKeys.ELEMENT, UIKeys.CHILD].includes(key)
        // );
        // if (!type)
        //   throw new RenderingError(
        //     `Only one type of decoration is allowed. Please choose between @uiprop, @uichild or @uielement`
        //   );
        const hasVisibilityGate =
          hasHiddenMetadata(model.constructor as Constructor<M>, key as string) ||
          getVisibilityGates(
            model.constructor as Constructor<M>,
            key as string
          ).length > 0;
        if (hasVisibilityGate && !type)
          throw new RenderingError(
            `No @uielement or @uichild found in "${key as string}". A visibility gate requires a UI definition.`
          );
        const fieldVisibility = this.resolveVisibility(
          model.constructor as object,
          key as string,
          visibilityContext
        );
        if (!fieldVisibility.renderSatisfied) {
          continue;
        }
        const hideDenied = !fieldVisibility.hideSatisfied;
        const sorted = Object.entries(decs)
          .map(([k, v]) => ({
            key: k,
            props: v,
          }))
          .sort((a) => {
            return [UIKeys.ELEMENT, UIKeys.CHILD].includes(a.key) ? -1 : 1;
          });
        sorted.forEach((dec) => {
          if (!dec) throw new RenderingError(`No decorator found`);

          switch (dec.key) {
            case UIKeys.PROP: {
              childProps[key as any] = dec.props as UIPropMetadata;
              break;
            }
            case UIKeys.CHILD: {
              const modelName =
                (dec.props as UIModelMetadata)?.props?.name || (key as string);
              try {
                const isPropertyModel =
                  Model.isModel(Model.build({}, modelName)) ||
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
              if (
                childConstructor &&
                !this.resolveVisibility(childConstructor as object, undefined, {
                  ...visibilityContext,
                  target: childConstructor as object,
                }).renderSatisfied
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
                ...(inheritProps?.props || {}),
                visibility: { hidden: resolvedHidden },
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
                    ? decProps.props
                    : key;

              const props = Object.assign(
                {},
                classDecorator.props?.item || {},
                item?.props || {},
                decProps?.props || {},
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
                  ? { hideFor: dec.props as string[] }
                  : dec.key === UIKeys.SHOW_FOR
                    ? { showFor: dec.props as string[] }
                    : {};
              const props = Object.assign(
                {},
                childProps?.props,
                uiProps.props || {},
                visibilityProps,
                uiProps?.props?.name
                  ? {
                      path: getPath(
                        globalProps?.childOf as string,
                        uiProps.props!.name
                      ),
                      childOf: undefined, // The childOf prop is passed by globalProps when it is a nested prop
                    }
                  : {},
                globalProps,
                { name: uiProps.props?.name || key }
              );

              if (dec.key === UIKeys.ELEMENT) {
                const elementVisibility = this.visibilityFor(
                  fieldVisibility,
                  (props as FieldProperties).hidden,
                  visibilityContext
                );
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
                    visibility: elementVisibility,
                  }),
                };
                const validationDecs = validationDecorators[
                  key as any
                ] as ValidationMetadata[];
                if (validationDecs) {
                  for (const dec of Object.entries(validationDecs).map(
                    ([k, v]) => ({ key: k, props: v })
                  )) {
                    if (this.isValidatableByAttribute(dec.key)) {
                      childDefinition.props[this.translate(dec.key)] =
                        this.toAttributeValue(dec.key, dec.props);
                      continue;
                    }
                    if (this.isValidatableByType(dec.key)) {
                      if (dec.key === HTML5InputTypes.DATE) {
                        childDefinition.props[UIKeys.FORMAT] =
                          dec.props.format || HTML5DateFormat;
                      }
                      childDefinition.props[UIKeys.TYPE] = dec.key;
                      continue;
                    }
                    if (this.isCustomValidator(dec.key)) {
                      props[UIKeys.SUB_TYPE] = dec.key;
                      if (dec.props?.message) {
                        props[UIKeys.VALIDATION_MESSAGE] = dec.props.message;
                      }
                    }
                  }
                }

                if (!childDefinition.props[UIKeys.TYPE]) {
                  const basicType = Metadata.type(
                    model.constructor as Constructor,
                    key as string
                  ).name;
                  childDefinition.props[UIKeys.TYPE] = this.translate(
                    basicType.toLowerCase(),
                    true
                  );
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
                      [dec.key]: uiProps,
                    });
                    // Authored `hidden` metadata is resolved once into
                    // `visibility` and never emitted.
                    if (dec.key === UIKeys.HIDDEN)
                      delete (child.props as Record<string, unknown>)["hidden"];
                  } else {
                    const { row, col, props } = dec.props as any;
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
              break;
            default:
              throw new RenderingError(`Invalid key: ${dec.key}`);
          }
        });
      }
    }

    globalProps = Object.assign({}, props, globalProps, {
      handlers: handlers || {},
    });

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
    const flavour = renderedByOf(model.constructor as Constructor<M>);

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
