declare module "@decaf-ts/decorator-validation" {
  interface ModelBuilder<M> {
    decorateClass(decorator: ClassDecorator): ModelBuilder<M>;
  }
}

declare module "@decaf-ts/decorator-validation" {
  export interface ModelBuilder<M> {
    uimodel(tag?: string, props?: Record<string, any>): ModelBuilder<M>;
    renderedBy(engine: string): ModelBuilder<M>;
    uilistmodel(name?: string, props?: Record<string, any>): ModelBuilder<M>;
    uihandlers(props?: Record<string, any>): ModelBuilder<M>;
    uilayout(
      tag: string,
      colsMode?: number | boolean,
      rows?: number | string[],
      props?: any
    ): ModelBuilder<M>;
    uisteppedmodel(
      tag: string,
      pages?: number | any[],
      paginated?: boolean,
      props?: any
    ): ModelBuilder<M>;
  }
}

export {};
