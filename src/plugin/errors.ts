import { InternalError } from "@decaf-ts/db-decorators";

/**
 * @description Error raised for invalid plugin definitions or contributions.
 * @summary Extends the Decaf {@link InternalError} hierarchy (never a raw
 * `Error`) with the standard `400` client-error code. Thrown by `definePlugin`,
 * `defineBundle`, and the contribution decorators when their input is invalid.
 *
 * @class PluginError
 * @extends InternalError
 * @param {string | Error | unknown} message Human-readable error message or cause.
 *
 * @example
 * ```typescript
 * import { definePlugin, PluginError } from "@decaf-ts/ui-decorators/plugin";
 *
 * try {
 *   definePlugin({ id: "", setup() {} });
 * } catch (error) {
 *   if (error instanceof PluginError) {
 *     console.error(error.message); // '"id" must be a non-empty string'
 *   }
 * }
 * ```
 */
export class PluginError extends InternalError {
  constructor(message: string | Error | unknown) {
    super(message, PluginError.name, 400);
  }
}

/**
 * @description Error raised for an invalid or unsupported plugin manifest.
 * @summary Extends the Decaf {@link InternalError} hierarchy with the standard
 * `400` client-error code. Thrown by `parsePluginManifest` when the manifest
 * shape, API version, capabilities, or dependency ranges are invalid.
 *
 * @class PluginManifestError
 * @extends InternalError
 * @param {string | Error | unknown} message Human-readable error message or cause.
 *
 * @example
 * ```typescript
 * import {
 *   parsePluginManifest,
 *   PluginManifestError,
 * } from "@decaf-ts/ui-decorators/plugin";
 *
 * try {
 *   parsePluginManifest({ name: "demo" });
 * } catch (error) {
 *   if (error instanceof PluginManifestError) {
 *     console.error(error.message); // 'Plugin manifest "decaf" must be an object'
 *   }
 * }
 * ```
 */
export class PluginManifestError extends InternalError {
  constructor(message: string | Error | unknown) {
    super(message, PluginManifestError.name, 400);
  }
}
