/**
 * @description Public entry point for the UI decorator runtime surface.
 * @summary Installs the UI validation runtime overrides and re-exports UI
 * constants, decorators, errors, rendering utilities, types, visibility
 * helpers, validators, components, event handlers, translation services, and
 * interfaces.
 * @module ui-decorators/ui
 */
import "./validator";
export * from "./overrides";

export * from "./constants";
export * from "./decorators";
export * from "./routes";
export * from "./errors";
export * from "./Rendering";
export * from "./types";
export * from "./utils";
export * from "./visibility";
export * from "./UIValidator";
export * from "./DecafComponent";
export * from "./DecafEventHandler";
export * from "./DecafTranslateService";
export * from "./interfaces";
