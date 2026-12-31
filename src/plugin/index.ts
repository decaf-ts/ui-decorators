/**
 * @namespace plugin
 * @summary Standalone, DOM-free plugin API surface.
 * @description Entry point for `@decaf-ts/ui-decorators/plugin`. Exposes the
 * plugin API version constants, contribution and manifest types, the Decaf error
 * hierarchy ({@link PluginError}, {@link PluginManifestError}), the definition
 * helpers {@link definePlugin} and {@link defineBundle}, the contribution
 * decorators (`@panel`, `@page`, `@flow`, `@theme`, `@locale`, `@generator`), the manifest
 * parser {@link parsePluginManifest}, and the UI event decorators re-exported
 * from the main package. Intended for host-agnostic plugin code: it imports no
 * Angular or DOM APIs.
 * @memberOf module:ui-decorators
 */
export * from "./constants";
export * from "./types";
export * from "./errors";
export * from "./registry";
export * from "./decorators";
export * from "./manifest";
export * from "./define";
export * from "./session-activity";
export * from "./message-action";
export { uion, uionclick, uionrender } from "../ui/decorators";
export type { UIEventHandler, UIEventName } from "../ui/types";
