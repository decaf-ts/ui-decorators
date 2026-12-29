/**
 * @description UI decorators module for TypeScript applications
 * @summary A collection of decorators and utilities for building UI components in TypeScript applications.
 * This module exports functionality from both the model and UI submodules, providing decorators for
 * rendering, component definition, and UI state management.
 *
 * Importing the package root restores the static import-time contract: it loads
 * `./overrides` and the model/UI override modules, which attach
 * `Model.prototype.render`, restore the `Model` UI static readers, apply the
 * validator translation override, and register the UI `ModelBuilder` helpers in
 * the shared `Metadata` `DecoratorCategories.MODEL_BUILDER` category. It also
 * registers the package version with `Metadata.registerLibrary`. No separate
 * setup step is required; `package.json#sideEffects` lists the root and static
 * override entries that run on import.
 * @module ui-decorators
 */
import { Metadata } from "@decaf-ts/decoration";
import "./overrides";
export * from "./overrides";
export * from "./model";
export * from "./ui";
export * from "./dashboard";
import { PACKAGE_NAME, VERSION } from "./version";
export * from "./version";

Metadata.registerLibrary(PACKAGE_NAME, VERSION);
