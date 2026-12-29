/**
 * @description Static UI overrides for the decorator-validation `Model` class
 * @summary Adds the render method and UI metadata static readers to `Model`
 * directly at import time. Importing this module applies `Model.prototype.render`
 * and the `Model.renderedBy`, `Model.uiPropertiesOf`, `Model.uiDecorationOf`,
 * `Model.uiModelOf`, `Model.uiElementOf`, `Model.uiListModelOf`,
 * `Model.uiHandlersFor`, `Model.uiLayoutOf`, `Model.uiIsHidden`,
 * `Model.uiIsHiddenOn`/`Model.uiHiddenOn`, `Model.uiTypeOf`, and
 * `Model.uiListItems` helpers, replacing the former free metadata-reader helpers.
 * This is the restored import-time/static contract; no separate setup step
 * exists.
 * @memberOf module:ui-decorators
 */

import { Model } from "@decaf-ts/decorator-validation";
import { RenderingEngine } from "../ui/Rendering";
import { Constructor, DecorationKeys, Metadata } from "@decaf-ts/decoration";
import {
  CrudOperationKeys,
  evaluateVisibility,
  getUIAttributeKey,
  getVisibilityGates,
  hasHiddenMetadata,
  isFeatureFlagGate,
  RenderingError,
  UIElementMetadata,
  UIKeys,
  UIModelMetadata,
  UIVisibilityContext,
} from "../ui/index";
import "./model";
import { NotFoundError } from "@decaf-ts/db-decorators";

/**
 * @description Renders the model using the appropriate rendering engine
 * @summary Delegates rendering to the RenderingEngine based on model metadata
 * This method implements the render method from the Renderable interface for all Model instances.
 * It uses the RenderingEngine to determine how to render the model based on its metadata.
 *
 * @template M Type of the model being rendered
 * @param {any[]} args Additional arguments to pass to the rendering engine
 * @return {any} The rendered output in the format determined by the rendering engine
 */
Model.prototype.render = function <M extends Model>(this: M, ...args: any[]) {
  return RenderingEngine.render(this, ...args);
};

/**
 * @description Resolves the rendering engine name configured for a model.
 * @summary Reads the `@renderedBy(...)` UI metadata reflect key for the model.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {string | undefined} Rendering engine name, or `undefined` when unset.
 * @function renderedBy
 * @memberOf module:ui-decorators
 */
(Model as any).renderedBy = function <M extends Model>(
  model: Constructor<M>
): string | undefined {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.RENDERED_BY));
}.bind(Model);

/**
 * @description Lists UI-decorated properties on a model.
 * @summary Returns the keys of the model's UI properties reflect metadata.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {string[] | undefined} Decorated property keys, or `undefined` when no UI metadata exists.
 * @function uiPropertiesOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiPropertiesOf = function <M extends Model>(
  model: Constructor<M>
): string[] | undefined {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES)
  );
  if (!meta) return undefined;
  return Object.keys(meta);
}.bind(Model);

/**
 * @description Reads UI decoration metadata for a model property.
 * @summary Returns the full UI decoration record for `prop`, or the value
 * stored under `key` when a key is supplied.
 * @param {Constructor<M>} model Model constructor to query.
 * @param {string} prop Property whose UI metadata is read.
 * @param {string} [key] Optional key within the property's UI metadata.
 * @returns {any} The property UI metadata, the requested key value, or `undefined` when absent.
 * @function uiDecorationOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiDecorationOf = function <M extends Model>(
  model: Constructor<M>,
  prop: string,
  key?: string
): any {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, prop)
  );
  if (!meta) return undefined;
  if (!key) return meta;
  return meta[key];
};

/**
 * @description Resolves the UI model metadata configured for a model.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {UIModelMetadata} Stored UI model metadata, if any.
 * @function uiModelOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiModelOf = function <M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UIMODEL));
};

/**
 * @description Resolves the UI element metadata configured for a model property.
 * @param {Constructor<M>} model Model constructor to query.
 * @param {string} prop Property whose UI element metadata is read.
 * @returns {UIElementMetadata | undefined} Stored element metadata, if any.
 * @function uiElementOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiElementOf = function <M extends Model>(
  model: Constructor<M>,
  prop: string
): UIElementMetadata | undefined {
  return Metadata.get(model, getUIAttributeKey(prop, UIKeys.ELEMENT));
};

/**
 * @description Resolves the UI list model metadata configured for a model.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {UIModelMetadata} Stored UI list model metadata, if any.
 * @function uiListModelOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiListModelOf = function <M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UILISTMODEL));
};

/**
 * @description Resolves the UI event handler metadata configured for a model.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {UIModelMetadata} Stored handler metadata, if any.
 * @function uiHandlersFor
 * @memberOf module:ui-decorators
 */
(Model as any).uiHandlersFor = function <M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.HANDLERS));
};

/**
 * @description Resolves the UI layout metadata configured for a model.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {UIModelMetadata} Stored layout metadata, if any.
 * @function uiLayoutOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiLayoutOf = function <M extends Model>(
  model: Constructor<M>
): UIModelMetadata {
  return Metadata.get(model, Metadata.key(UIKeys.REFLECT, UIKeys.UILAYOUT));
};

/**
 * @description Reports whether a model property is statically hidden in the UI.
 * @summary True when the property carries hidden metadata or a non-feature-flag
 * `hide` visibility gate.
 * @param {Constructor<M>} model Model constructor to query.
 * @param {string} prop Property to inspect.
 * @returns {boolean} Whether the property is hidden.
 * @function uiIsHidden
 * @memberOf module:ui-decorators
 */
(Model as any).uiIsHidden = function <M extends Model>(
  model: Constructor<M>,
  prop: string
): boolean {
  return (
    hasHiddenMetadata(model, prop) ||
    getVisibilityGates(model, prop).some(
      (gate) => gate.kind === "hide" && !isFeatureFlagGate(gate)
    )
  );
};

/**
 * @description Reports whether a model property is hidden for a CRUD operation.
 * @summary Without `op`, returns the authored hidden operation list or whether
 * any static hide gate is configured. With `op`, evaluates visibility gates for
 * that operation and returns the negated visibility result.
 * @param {Constructor<M>} model Model constructor to query.
 * @param {string} prop Property to inspect.
 * @param {CrudOperationKeys} [op] Optional CRUD operation to evaluate.
 * @returns {CrudOperationKeys[] | boolean} Authored hidden operations or boolean hidden status.
 * @function uiIsHiddenOn
 * @memberOf module:ui-decorators
 */
(Model as any).uiIsHiddenOn = function <M extends Model>(
  model: Constructor<M>,
  prop: string,
  op?: CrudOperationKeys
): CrudOperationKeys[] | boolean {
  const authoredHidden = Metadata.get(
    model,
    getUIAttributeKey(prop, UIKeys.HIDDEN)
  ) as CrudOperationKeys[] | undefined;
  const gates = getVisibilityGates(model, prop);
  if (!op) {
    if (authoredHidden) return authoredHidden;
    if (!gates.length) return false;
    return gates.some(
      (gate) => gate.kind === "hide" && !isFeatureFlagGate(gate)
    );
  }
  const context: UIVisibilityContext = {
    target: model,
    property: prop,
    operation: op,
    namespaces: new Set<string>(),
  };
  return !evaluateVisibility(model, prop, context);
};

/**
 * @description Alias for `Model.uiIsHiddenOn`
 * @summary Exposes the `uiHiddenOn` runtime helper expected by the ambient
 * `Model.uiHiddenOn` declarations in `ui-decorators/src/model/model.ts` by
 * referencing the `uiIsHiddenOn` implementation.
 * @function uiHiddenOn
 * @memberOf module:ui-decorators
 */
(Model as any).uiHiddenOn = (Model as any).uiIsHiddenOn;

/**
 * @description Resolves the single UI type decoration configured for a model property.
 * @summary Requires exactly one of `@uiprop`, `@uichild`, or `@uielement` metadata
 * on the property and returns its metadata record.
 * @param {Constructor<M>} model Model constructor to query.
 * @param {string} prop Property whose UI type metadata is resolved.
 * @returns {UIModelMetadata} The matching UI type metadata.
 * @throws {NotFoundError} When no property metadata or no UI type decoration exists.
 * @throws {RenderingError} When more than one UI type decoration is configured.
 * @function uiTypeOf
 * @memberOf module:ui-decorators
 */
(Model as any).uiTypeOf = function <M extends Model>(
  model: Constructor<M>,
  prop: string
): UIModelMetadata {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, prop)
  );
  if (!meta)
    throw new NotFoundError(
      `No metadata found for property '${prop}' on model '${model.name}'`
    );
  const keys = Object.keys(meta).filter((k) =>
    [UIKeys.PROP, UIKeys.ELEMENT, UIKeys.CHILD].includes(k)
  );
  if (keys.length === 0)
    throw new NotFoundError(
      `No UI type metadata found for property '${prop}' on model '${model.name}'`
    );
  if (keys.length > 1)
    throw new RenderingError(
      `Only one type of decoration is allowed. Please choose between @uiprop, @uichild or @uielement`
    );
  return meta[keys[0]];
};
//
// (Metadata as any).uiElements = function <M extends Model>(
//   model: Constructor<M>
// ): string[] | undefined {
//   const props = Metadata.uiPropertiesOf(model);
//   if (!props) return undefined;
//   return props
//     .map((prop) => Metadata.get(model, getUIAttributeKey(prop, UIKeys.ELEMENT)))
//     .filter(Boolean);
// }.bind(Model);

/**
 * @description Lists the UI-decorated property keys used as list items for a model.
 * @summary Returns the keys of the model's UI properties reflect metadata, or
 * `undefined` when no UI metadata exists.
 * @param {Constructor<M>} model Model constructor to query.
 * @returns {string[] | undefined} Decorated property keys, or `undefined` when absent.
 * @function uiListItems
 * @memberOf module:ui-decorators
 */
(Model as any).uiListItems = function <M extends Model>(
  this: Metadata,
  model: Constructor<M>
): string[] | undefined {
  const meta = Metadata.get(
    model,
    Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES)
  );
  if (!meta) return undefined;
  return Object.keys(meta);
}.bind(Model);
