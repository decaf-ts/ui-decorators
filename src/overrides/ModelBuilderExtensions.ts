/**
 * @description UI `ModelBuilder` helper registrations
 * @summary Augments the `@decaf-ts/decorator-validation` `ModelBuilder`
 * interface with the UI class-decorator helpers and registers their runtime
 * implementations under `Metadata` `DecoratorCategories.MODEL_BUILDER` at
 * import time. Model builders discover these helpers automatically through the
 * shared category metadata. `package.json#sideEffects` declares this module as
 * an import-time registration entry.
 * @memberOf module:ui-decorators
 */
import "@decaf-ts/decorator-validation";
import { DecoratorCategories, Metadata } from "@decaf-ts/decoration";
import {
  uihandlers,
  uilayout,
  uilistmodel,
  uimodel,
  uisteppedmodel,
  renderedBy,
} from "../model/decorators";

declare module "@decaf-ts/decorator-validation" {
  interface ModelBuilder<M> {
    /**
     * @description Applies the `@uimodel()` class decorator to the model being built
     * @param {string} [tag] - Optional UI model tag.
     * @param {Record<string, any>} [props] - Optional UI model props.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    uimodel(tag?: string, props?: Record<string, any>): ModelBuilder<M>;
    /**
     * @description Applies the `@renderedBy()` class decorator to the model being built
     * @param {string} engine - The rendering engine flavour.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    renderedBy(engine: string): ModelBuilder<M>;
    /**
     * @description Applies the `@uilistmodel()` class decorator to the model being built
     * @param {string} [name] - Optional list model name.
     * @param {Record<string, any>} [props] - Optional list model props.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    uilistmodel(name?: string, props?: Record<string, any>): ModelBuilder<M>;
    /**
     * @description Applies the `@uihandlers()` class decorator to the model being built
     * @param {Record<string, any>} [props] - Optional handler props.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    uihandlers(props?: Record<string, any>): ModelBuilder<M>;
    /**
     * @description Applies the `@uilayout()` class decorator to the model being built
     * @param {string} tag - The layout tag.
     * @param {number | boolean} [colsMode] - Optional column mode.
     * @param {number | string[]} [rows] - Optional row configuration.
     * @param {any} [props] - Optional layout props.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    uilayout(
      tag: string,
      colsMode?: number | boolean,
      rows?: number | string[],
      props?: any
    ): ModelBuilder<M>;
    /**
     * @description Applies the `@uisteppedmodel()` class decorator to the model being built
     * @param {string} tag - The stepped model tag.
     * @param {number | any[]} [pages] - Optional page count or definitions.
     * @param {boolean} [paginated] - Whether the stepped model is paginated.
     * @param {any} [props] - Optional stepped model props.
     * @returns {ModelBuilder<M>} The model builder for chaining.
     */
    uisteppedmodel(
      tag: string,
      pages?: number | any[],
      paginated?: boolean,
      props?: any
    ): ModelBuilder<M>;
  }
}

/**
 * @description UI helper functions registered on `ModelBuilder`
 * @summary Maps each UI builder method name to the function that applies the
 * corresponding class decorator and returns the builder for chaining. Keys are
 * registered in `DecoratorCategories.MODEL_BUILDER` at import time.
 * @constant builderExtensions
 * @memberOf module:ui-decorators
 */
const builderExtensions: Record<string, (this: any, ...args: any[]) => any> = {
  uimodel(this: any, tag?: string, props?: Record<string, any>) {
    return this.decorateClass(uimodel(tag, props));
  },
  renderedBy(this: any, engine: string) {
    return this.decorateClass(renderedBy(engine));
  },
  uilistmodel(this: any, name?: string, props?: Record<string, any>) {
    return this.decorateClass(uilistmodel(name, props));
  },
  uihandlers(this: any, props?: Record<string, any>) {
    return this.decorateClass(uihandlers(props));
  },
  uilayout(
    this: any,
    tag: string,
    colsMode?: number | boolean,
    rows?: number | string[],
    props?: any
  ) {
    return this.decorateClass(uilayout(tag, colsMode, rows, props));
  },
  uisteppedmodel(
    this: any,
    tag: string,
    pages?: number | any[],
    paginated?: boolean,
    props?: any
  ) {
    return this.decorateClass(uisteppedmodel(tag, pages, paginated, props));
  },
};

/**
 * @description Registers UI ModelBuilder helpers at import time
 * @summary Registers every `builderExtensions` entry under
 * `DecoratorCategories.MODEL_BUILDER` in the shared `Metadata` registry so
 * `ModelBuilder` discovers the UI methods automatically. This is the complete
 * initialization path; no separate setup step is involved.
 * @memberOf module:ui-decorators
 */
for (const [key, fn] of Object.entries(builderExtensions)) {
  Metadata.registerDecorator(DecoratorCategories.MODEL_BUILDER, key, fn);
}
