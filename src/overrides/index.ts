/**
 * @description UI overrides barrel
 * @summary Loads the import-time model overrides (the `Model.prototype.render`
 * patch and restored `Model` UI static readers) and re-exports the UI
 * `ModelBuilder` helper registrations. No separate setup step is required.
 * @memberOf module:ui-decorators
 */
import "../model/overrides";

export * from "./ModelBuilderExtensions";
