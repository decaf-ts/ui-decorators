import { PLUGIN_API_VERSION } from "./constants";
import { PluginError } from "./errors";
import type { PluginBundle, PluginDefinition } from "./types";

function requireId(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim().length) {
    throw new PluginError(`"${field}" must be a non-empty string`);
  }
  return value;
}

/**
 * @description Validates and normalizes a plugin definition.
 * @summary Checks that the definition is an object with a non-empty `id` and a
 * `setup` function, validates the optional `apiVersion` as an integer, and
 * returns a copy with `id` trimmed-free and `apiVersion` defaulted to
 * {@link PLUGIN_API_VERSION}. The input object is not mutated.
 *
 * @param {PluginDefinition} definition The plugin definition to validate.
 * @returns {PluginDefinition} A normalized copy of the definition.
 * @throws {PluginError} If the definition is not an object, `id` is missing or
 * empty, `setup` is not a function, or `apiVersion` is not an integer.
 * @function definePlugin
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import { definePlugin } from "@decaf-ts/ui-decorators/plugin";
 *
 * export const demoPlugin = definePlugin({
 *   id: "demo",
 *   setup(context) {
 *     context.registry.registerPage({ kind: "page", id: "demo", path: "/demo" });
 *   },
 * });
 * ```
 */
export function definePlugin(definition: PluginDefinition): PluginDefinition {
  if (!definition || typeof definition !== "object") {
    throw new PluginError("definePlugin requires a plugin definition object");
  }
  const id = requireId(definition.id, "id");
  if (typeof definition.setup !== "function") {
    throw new PluginError(`Plugin "${id}" must provide a setup(context) function`);
  }
  const apiVersion = definition.apiVersion ?? PLUGIN_API_VERSION;
  if (!Number.isInteger(apiVersion)) {
    throw new PluginError(`Plugin "${id}" apiVersion must be an integer`);
  }
  return { ...definition, id, apiVersion };
}

/**
 * @description Validates and normalizes a plugin bundle.
 * @summary Checks that the bundle is an object with a non-empty `name` and a
 * `register` function, then returns a copy with the validated name. The input
 * object is not mutated.
 *
 * @param {PluginBundle} bundle The bundle definition to validate.
 * @returns {PluginBundle} A normalized copy of the bundle definition.
 * @throws {PluginError} If the bundle is not an object, `name` is missing or
 * empty, or `register` is not a function.
 * @function defineBundle
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import { defineBundle } from "@decaf-ts/ui-decorators/plugin";
 *
 * export const demoBundle = defineBundle({
 *   name: "demo-bundle",
 *   register(context) {
 *     context.bus.emit("bundle:registered", context.pluginId);
 *   },
 * });
 * ```
 */
export function defineBundle(bundle: PluginBundle): PluginBundle {
  if (!bundle || typeof bundle !== "object") {
    throw new PluginError("defineBundle requires a bundle definition object");
  }
  const name = requireId(bundle.name, "name");
  if (typeof bundle.register !== "function") {
    throw new PluginError(
      `Plugin bundle "${name}" must provide a register(context) function`
    );
  }
  return { ...bundle, name };
}
