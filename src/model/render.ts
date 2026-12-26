import { Model } from "@decaf-ts/decorator-validation";
import { RenderingEngine } from "../ui/Rendering";

/**
 * @description Renders a model through the active rendering engine
 * @summary Delegates to {@link RenderingEngine.render} with the model and supplied arguments.
 * @template M The model type extending Model.
 * @template R The rendered output type.
 * @param {M} model - The model instance to render.
 * @param {...any} args - Additional rendering arguments forwarded to the engine.
 * @returns {R} The rendered output.
 * @function render
 * @memberOf module:ui-decorators
 */
export function render<M extends Model, R = any>(
  model: M,
  ...args: any[]
): R {
  return RenderingEngine.render(model, ...args);
}
