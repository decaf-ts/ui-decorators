import { Constructor, DecorationKeys, Metadata } from "@decaf-ts/decoration";
import { Model } from "@decaf-ts/decorator-validation";
import { NotFoundError } from "@decaf-ts/db-decorators";
import { UIKeys } from "../ui/constants";
import {
  CrudOperationKeys,
  UIElementMetadata,
  UIModelMetadata,
  UIVisibilityContext,
} from "../ui/types";
import {
  evaluateVisibility,
  getVisibilityGates,
  hasHiddenMetadata,
  isFeatureFlagGate,
} from "../ui/visibility";
import { RenderingError } from "../ui/errors";
import { getUIAttributeKey } from "../ui/utils";

/**
 * @description Resolves the render engine declared for a model
 * @summary Reads the `@renderedBy()` metadata and returns the engine name, or `undefined` when undeclared.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {string | undefined} The render engine name, or `undefined`.
 * @function renderedByOf
 * @memberOf module:ui-decorators
 */
export function renderedByOf<M extends Model>(
  model: Constructor<M>
): string | undefined {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.RENDERED_BY));
}

/**
 * @description Lists decorated UI properties of a model
 * @summary Returns the names of properties carrying UI decoration metadata, or `undefined` when none are decorated.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {string[] | undefined} The decorated property names, or `undefined`.
 * @function uiPropertiesOf
 * @memberOf module:ui-decorators
 */
export function uiPropertiesOf<M extends Model>(
  model: Constructor<M>
): string[] | undefined {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES)
  );
  if (!meta) return undefined;
  return Object.keys(meta);
}

/**
 * @description Reads UI decoration metadata for a model property
 * @summary Returns the property's UI decoration metadata, or a specific key within it when requested.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string | number | symbol} prop - The property name.
 * @param {string} [key] - Optional metadata key to select.
 * @returns {any} The property UI decoration metadata, or `undefined` when absent.
 * @function uiDecorationOf
 * @memberOf module:ui-decorators
 */
export function uiDecorationOf<M extends Model>(
  model: Constructor<M>,
  prop: string | number | symbol,
  key?: string
): any {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, String(prop))
  );
  if (!meta) return undefined;
  if (!key) return meta;
  return meta[key];
}

/**
 * @description Reads the UI model metadata of a model
 * @summary Returns the metadata declared by `@uimodel()` on the model constructor.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {UIModelMetadata} The UI model metadata.
 * @function uiModelOf
 * @memberOf module:ui-decorators
 */
export function uiModelOf<M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UIMODEL));
}

/**
 * @description Reads UI element metadata for a model property
 * @summary Returns the metadata declared by `@uielement()` for the given property.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string | number | symbol} prop - The property name.
 * @returns {UIElementMetadata | undefined} The UI element metadata, or `undefined` when absent.
 * @function uiElementOf
 * @memberOf module:ui-decorators
 */
export function uiElementOf<M extends Model>(
  model: Constructor<M>,
  prop: string | number | symbol
): UIElementMetadata | undefined {
  return Metadata.get(
    model,
    getUIAttributeKey(String(prop), UIKeys.ELEMENT)
  );
}

/**
 * @description Reads the UI list-model metadata of a model
 * @summary Returns the metadata declared by `@uilistmodel()` on the model constructor.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {UIModelMetadata} The UI list-model metadata.
 * @function uiListModelOf
 * @memberOf module:ui-decorators
 */
export function uiListModelOf<M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UILISTMODEL));
}

/**
 * @description Reads the UI handlers metadata of a model
 * @summary Returns the metadata declared by `@uihandlers()` on the model constructor.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {UIModelMetadata} The UI handlers metadata.
 * @function uiHandlersFor
 * @memberOf module:ui-decorators
 */
export function uiHandlersFor<M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.HANDLERS));
}

/**
 * @description Reads the UI layout metadata of a model
 * @summary Returns the metadata declared by `@uilayout()` on the model constructor.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {UIModelMetadata} The UI layout metadata.
 * @function uiLayoutOf
 * @memberOf module:ui-decorators
 */
export function uiLayoutOf<M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UILAYOUT));
}

/**
 * @description Checks whether a model property is hidden in the UI
 * @summary Returns `true` when the property carries hidden metadata or a non-feature-flag visibility gate that hides it.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string | number | symbol} prop - The property name.
 * @returns {boolean} `true` when the property is hidden.
 * @function uiIsHidden
 * @memberOf module:ui-decorators
 */
export function uiIsHidden<M extends Model>(
  model: Constructor<M>,
  prop: string | number | symbol
): boolean {
  return (
    hasHiddenMetadata(model, String(prop)) ||
    getVisibilityGates(model, String(prop)).some(
      (gate) => gate.kind === "hide" && !isFeatureFlagGate(gate)
    )
  );
}

/**
 * @description Resolves operation-specific hidden state for a model property
 * @summary Without an operation, returns the authored hidden operations or whether a hiding gate applies. With an operation, evaluates the visibility gates for that operation and reports whether the property is hidden.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string | number | symbol} prop - The property name.
 * @param {CrudOperationKeys} [op] - Optional CRUD operation to evaluate.
 * @returns {CrudOperationKeys[] | boolean} The hidden operations, or whether the property is hidden for the given operation.
 * @function uiIsHiddenOn
 * @memberOf module:ui-decorators
 */
export function uiIsHiddenOn<M extends Model>(
  model: Constructor<M>,
  prop: string | number | symbol,
  op?: CrudOperationKeys
): CrudOperationKeys[] | boolean {
  const authoredHidden = Metadata.get(
    model,
    getUIAttributeKey(String(prop), UIKeys.HIDDEN)
  ) as CrudOperationKeys[] | undefined;
  const gates = getVisibilityGates(model, String(prop));
  if (!op) {
    if (authoredHidden) return authoredHidden;
    if (!gates.length) return false;
    return gates.some(
      (gate) => gate.kind === "hide" && !isFeatureFlagGate(gate)
    );
  }
  const context: UIVisibilityContext = {
    target: model,
    property: String(prop),
    operation: op,
    namespaces: new Set<string>(),
  };
  return !evaluateVisibility(model, String(prop), context);
}

/**
 * @description Alias of {@link uiIsHiddenOn}
 * @summary Backwards-compatible alias for the operation-specific hidden predicate.
 * @const uiHiddenOn
 * @memberOf module:ui-decorators
 */
export const uiHiddenOn = uiIsHiddenOn;

/**
 * @description Resolves the UI decoration type for a model property
 * @summary Inspects the property's UI metadata and returns the single active decoration (`prop`, `element` or `child`). Throws when no metadata exists or when more than one decoration type is present.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string | number | symbol} prop - The property name.
 * @returns {UIModelMetadata} The active UI decoration metadata.
 * @function uiTypeOf
 * @memberOf module:ui-decorators
 */
export function uiTypeOf<M extends Model>(
  model: Constructor<M>,
  prop: string | number | symbol
): UIModelMetadata {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, String(prop))
  );
  if (!meta)
    throw new NotFoundError(
      `No metadata found for property '${String(prop)}' on model '${model.name}'`
    );
  const keys = Object.keys(meta).filter((k) =>
    [UIKeys.PROP, UIKeys.ELEMENT, UIKeys.CHILD].includes(k)
  );
  if (keys.length === 0)
    throw new NotFoundError(
      `No UI type metadata found for property '${String(prop)}' on model '${model.name}'`
    );
  if (keys.length > 1)
    throw new RenderingError(
      `Only one type of decoration is allowed. Please choose between @uiprop, @uichild or @uielement`
    );
  return meta[keys[0]];
}

/**
 * @description Lists decorated items of a model for list rendering
 * @summary Returns the names of properties carrying UI decoration metadata, or `undefined` when none are decorated.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @returns {string[] | undefined} The decorated item names, or `undefined`.
 * @function uiListItems
 * @memberOf module:ui-decorators
 */
export function uiListItems<M extends Model>(
  model: Constructor<M>
): string[] | undefined {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES)
  );
  if (!meta) return undefined;
  return Object.keys(meta);
}
