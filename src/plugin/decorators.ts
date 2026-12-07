import { Constructor, Metadata } from "@decaf-ts/decoration";
import { UIKeys } from "../ui/constants";
import {
  FLOW_PHASES,
  GENERATOR_PHASES,
  PANEL_LAYERS,
  PLUGIN_KEYS,
  type FlowPhase,
  type GeneratorPhase,
  type PanelLayer,
  type PluginContributionKind,
} from "./constants";
import { PluginError } from "./errors";
import type {
  FlowStepContribution,
  GeneratorContribution,
  LocaleNamespaceContribution,
  PageContribution,
  PanelContribution,
  PanelPlacement,
  PanelScope,
  PluginContribution,
  PluginContributionOfKind,
  ThemeContribution,
} from "./types";

const CONTRIBUTIONS_KEY = Metadata.key(
  UIKeys.REFLECT,
  PLUGIN_KEYS.CONTRIBUTIONS
);

function nonEmptyString(value: unknown, field: string, decorator: string): string {
  if (typeof value !== "string" || !value.trim().length) {
    throw new PluginError(
      `@${decorator} requires "${field}" to be a non-empty string`
    );
  }
  return value;
}

function optionalNumber(value: unknown, field: string, decorator: string) {
  if (typeof value === "undefined") return undefined;
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new PluginError(`@${decorator} requires "${field}" to be a number`);
  }
  return value;
}

function stringArray(value: unknown, field: string, decorator: string): string[] {
  if (!Array.isArray(value) || !value.length) {
    throw new PluginError(
      `@${decorator} requires "${field}" to be a non-empty array of strings`
    );
  }
  return value.map((entry, index) =>
    nonEmptyString(entry, `${field}[${index}]`, decorator)
  );
}

function optionalString(
  value: unknown,
  field: string,
  decorator: string
): string | undefined {
  if (typeof value === "undefined") return undefined;
  return nonEmptyString(value, field, decorator);
}

function optionalStringArray(
  value: unknown,
  field: string,
  decorator: string
): string[] | undefined {
  if (typeof value === "undefined") return undefined;
  if (!Array.isArray(value)) {
    throw new PluginError(
      `@${decorator} requires "${field}" to be an array of strings`
    );
  }
  return value.map((entry, index) =>
    nonEmptyString(entry, `${field}[${index}]`, decorator)
  );
}

function panelScope(
  value: PanelScope | undefined,
  decorator: string
): PanelScope | undefined {
  if (typeof value === "undefined") return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PluginError(`@${decorator} requires "scope" to be an object`);
  }
  const scope: PanelScope = {};
  const routes = optionalStringArray(value.routes, "scope.routes", decorator);
  const kinds = optionalStringArray(value.kinds, "scope.kinds", decorator);
  const tags = optionalStringArray(value.tags, "scope.tags", decorator);
  if (typeof routes !== "undefined") scope.routes = routes;
  if (typeof kinds !== "undefined") scope.kinds = kinds;
  if (typeof tags !== "undefined") scope.tags = tags;
  return scope;
}

function addContribution(
  target: object,
  contribution: PluginContribution
): void {
  const constructor = (
    typeof target === "function" ? target : target.constructor
  ) as Constructor;
  const existing =
    (Metadata.get(constructor, CONTRIBUTIONS_KEY) as
      | PluginContribution[]
      | undefined) ?? [];
  const next = existing.filter(
    (entry) =>
      entry.kind !== contribution.kind || entry.id !== contribution.id
  );
  next.push(contribution);
  Metadata.set(constructor, CONTRIBUTIONS_KEY, next);
}

function classContribution<T extends PluginContribution>(
  build: (target: object) => T
): ClassDecorator {
  return function pluginContributionDecorator(target) {
    addContribution(target, build(target));
    return target;
  };
}

/**
 * @description Options accepted by the `@panel` decorator.
 * @summary The panel contribution fields minus the `kind` discriminant, which
 * the decorator supplies. `id` and `slot` are required.
 *
 * @typedef {Object} PanelOptions
 * @memberOf module:ui-decorators.plugin
 */
export type PanelOptions = Omit<PanelContribution, "kind">;

/**
 * @description Marks a class as a panel contribution.
 * @summary Validates the panel options and stores a {@link PanelContribution}
 * in the decorated class's metadata, replacing any prior contribution with the
 * same `kind` and `id`. When `component` is omitted it defaults to the
 * decorated class name. Reads contributions later with
 * {@link collectPluginContributions} or {@link getPluginContributions}.
 *
 * @param {PanelOptions} options Panel placement and rendering options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `id` or `slot` is empty, `layer` is not a known
 * {@link PanelLayer}, or a numeric option is not a number.
 * @function panel
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { panel } from "@decaf-ts/ui-decorators/plugin";
 *
 * @panel({ id: "inspector", slot: "sidebar", width: "md", layer: "over" })
 * class InspectorPanel {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @panel
 *   participant Metadata
 *   Author->>Decorator: @panel(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate id, slot, layer, numbers
 *   Decorator->>Decorator: build PanelContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function panel(options: PanelOptions) {
  return classContribution<PanelContribution>((target) => {
    const id = nonEmptyString(options.id, "id", "panel");
    const slot = nonEmptyString(options.slot, "slot", "panel");
    const layer = options.layer as PanelLayer | undefined;
    if (typeof layer !== "undefined" && !PANEL_LAYERS.includes(layer)) {
      throw new PluginError(
        `@panel requires "layer" to be one of ${PANEL_LAYERS.join(", ")}`
      );
    }
    const position: PanelPlacement | undefined = options.position
      ? {
          top: optionalNumber(options.position.top, "position.top", "panel"),
          right: optionalNumber(
            options.position.right,
            "position.right",
            "panel"
          ),
          bottom: optionalNumber(
            options.position.bottom,
            "position.bottom",
            "panel"
          ),
          left: optionalNumber(options.position.left, "position.left", "panel"),
        }
      : undefined;
    return {
      ...options,
      kind: "panel",
      id,
      slot,
      replaces: optionalString(options.replaces, "replaces", "panel"),
      scope: panelScope(options.scope, "panel"),
      pluginId: options.pluginId,
      order: optionalNumber(options.order, "order", "panel"),
      weight: optionalNumber(options.weight, "weight", "panel"),
      layer,
      z: optionalNumber(options.z, "z", "panel"),
      position,
      component:
        options.component ?? (target as { name?: string })?.name ?? undefined,
    };
  });
}

/**
 * @description Options accepted by the `@page` decorator.
 * @summary The page contribution fields minus the `kind` discriminant, with
 * `id` optional and defaulting to `path`.
 *
 * @typedef {Object} PageOptions
 * @memberOf module:ui-decorators.plugin
 */
export type PageOptions = Omit<PageContribution, "kind" | "id"> & {
  id?: string;
};

/**
 * @description Marks a class as a page contribution.
 * @summary Validates the page options and stores a {@link PageContribution} in
 * the decorated class's metadata, replacing any prior contribution with the
 * same `kind` and `id`. The contribution id defaults to `path`, and `component`
 * defaults to the decorated class name.
 *
 * @param {PageOptions} options Page route and rendering options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `path` is empty, an explicit `id` is empty, or the
 * numeric `order` is not a number.
 * @function page
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { page } from "@decaf-ts/ui-decorators/plugin";
 *
 * @page({ path: "/demo", title: "Demo" })
 * class DemoPage {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @page
 *   participant Metadata
 *   Author->>Decorator: @page(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate path, explicit id, order
 *   Decorator->>Decorator: build PageContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function page(options: PageOptions) {
  return classContribution<PageContribution>((target) => {
    const path = nonEmptyString(options.path, "path", "page");
    const id =
      typeof options.id === "undefined"
        ? path
        : nonEmptyString(options.id, "id", "page");
    return {
      ...options,
      kind: "page",
      id,
      path,
      order: optionalNumber(options.order, "order", "page"),
      component:
        options.component ?? (target as { name?: string })?.name ?? undefined,
    };
  });
}

/**
 * @description Options accepted by the `@flow` decorator.
 * @summary The flow step contribution fields minus the `kind` discriminant,
 * with `id` optional and defaulting to `${phase}:${component}`.
 *
 * @typedef {Object} FlowOptions
 * @memberOf module:ui-decorators.plugin
 */
export type FlowOptions = Omit<FlowStepContribution, "kind" | "id"> & {
  id?: string;
};

/**
 * @description Marks a class as a flow step contribution.
 * @summary Validates the flow options and stores a {@link FlowStepContribution}
 * in the decorated class's metadata, replacing any prior contribution with the
 * same `kind` and `id`. The contribution id defaults to
 * `${phase}:${component}` when not supplied.
 *
 * @param {FlowOptions} options Flow phase and rendering options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `phase` is empty or not a known {@link FlowPhase},
 * an explicit `id` is empty, or the numeric `order` is not a number.
 * @function flow
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { flow } from "@decaf-ts/ui-decorators/plugin";
 *
 * @flow({ phase: "boot-after" })
 * class WarmCaches {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @flow
 *   participant Metadata
 *   Author->>Decorator: @flow(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate phase, explicit id, order
 *   Decorator->>Decorator: build FlowStepContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function flow(options: FlowOptions) {
  return classContribution<FlowStepContribution>((target) => {
    const phase = nonEmptyString(
      options.phase,
      "phase",
      "flow"
    ) as FlowPhase;
    if (!FLOW_PHASES.includes(phase)) {
      throw new PluginError(
        `@flow requires "phase" to be one of ${FLOW_PHASES.join(", ")}`
      );
    }
    const component =
      options.component ?? (target as { name?: string })?.name ?? undefined;
    const id =
      typeof options.id === "undefined"
        ? `${phase}:${component ?? "flow"}`
        : nonEmptyString(options.id, "id", "flow");
    return {
      ...options,
      kind: "flow",
      id,
      phase,
      order: optionalNumber(options.order, "order", "flow"),
      component,
    };
  });
}

/**
 * @description Options accepted by the `@theme` decorator.
 * @summary The theme contribution fields minus the `kind` discriminant, with
 * `id` optional and defaulting to `name`.
 *
 * @typedef {Object} ThemeOptions
 * @memberOf module:ui-decorators.plugin
 */
export type ThemeOptions = Omit<ThemeContribution, "kind" | "id"> & {
  id?: string;
};

/**
 * @description Marks a class as a theme contribution.
 * @summary Validates the theme options and stores a {@link ThemeContribution}
 * in the decorated class's metadata, replacing any prior contribution with the
 * same `kind` and `id`. The contribution id defaults to the theme name.
 *
 * @param {ThemeOptions} options Theme name and stylesheet options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `name` or an explicit `id` is empty, or
 * `stylesheets` is not a non-empty array of non-empty strings.
 * @function theme
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { theme } from "@decaf-ts/ui-decorators/plugin";
 *
 * @theme({ name: "midnight", stylesheets: ["/themes/midnight.css"] })
 * class MidnightTheme {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @theme
 *   participant Metadata
 *   Author->>Decorator: @theme(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate name, id, stylesheets
 *   Decorator->>Decorator: build ThemeContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function theme(options: ThemeOptions) {
  return classContribution<ThemeContribution>(() => {
    const name = nonEmptyString(options.name, "name", "theme");
    const id =
      typeof options.id === "undefined"
        ? name
        : nonEmptyString(options.id, "id", "theme");
    return {
      ...options,
      kind: "theme",
      id,
      name,
      stylesheets: stringArray(options.stylesheets, "stylesheets", "theme"),
    };
  });
}

/**
 * @description Options accepted by the `@locale` decorator.
 * @summary The locale namespace contribution fields minus the `kind`
 * discriminant, with `id` optional and defaulting to `namespace`.
 *
 * @typedef {Object} LocaleOptions
 * @memberOf module:ui-decorators.plugin
 */
export type LocaleOptions = Omit<LocaleNamespaceContribution, "kind" | "id"> & {
  id?: string;
};

/**
 * @description Marks a class as a locale namespace contribution.
 * @summary Validates the locale options and stores a
 * {@link LocaleNamespaceContribution} in the decorated class's metadata,
 * replacing any prior contribution with the same `kind` and `id`. The
 * contribution id defaults to the translation namespace.
 *
 * @param {LocaleOptions} options Locale namespace and file options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `namespace` or an explicit `id` is empty, or `files`
 * is not a non-empty array of non-empty strings.
 * @function locale
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { locale } from "@decaf-ts/ui-decorators/plugin";
 *
 * @locale({ namespace: "demo", files: ["/locales/en.json"] })
 * class DemoLocale {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @locale
 *   participant Metadata
 *   Author->>Decorator: @locale(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate namespace, id, files
 *   Decorator->>Decorator: build LocaleNamespaceContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function locale(options: LocaleOptions) {
  return classContribution<LocaleNamespaceContribution>(() => {
    const namespace = nonEmptyString(options.namespace, "namespace", "locale");
    const id =
      typeof options.id === "undefined"
        ? namespace
        : nonEmptyString(options.id, "id", "locale");
    return {
      ...options,
      kind: "locale",
      id,
      namespace,
      files: stringArray(options.files, "files", "locale"),
    };
  });
}

/**
 * @description Options accepted by the `@generator` decorator.
 * @summary The generator contribution fields minus the `kind` discriminant,
 * with `id` optional and defaulting to `${phase}:${handler}` and `handler`
 * defaulting to the decorated class name.
 *
 * @typedef {Object} GeneratorOptions
 * @memberOf module:ui-decorators.plugin
 */
export type GeneratorOptions = Omit<
  GeneratorContribution,
  "kind" | "id" | "handler"
> & {
  id?: string;
  handler?: string;
};

/**
 * @description Marks a class as a build-time generator contribution.
 * @summary Validates the generator options and stores a
 * {@link GeneratorContribution} in the decorated class's metadata, replacing
 * any prior contribution with the same `kind` and `id`. The `handler` defaults
 * to the decorated class name and the contribution id defaults to
 * `${phase}:${handler}` when not supplied.
 *
 * @param {GeneratorOptions} options Build-time phase and handler options.
 * @returns {ClassDecorator} A class decorator that records the contribution.
 * @throws {PluginError} If `phase` is empty or not a known {@link GeneratorPhase},
 * or an explicit `id`/`handler` is empty, or the numeric `order` is not a number.
 * @function generator
 * @category Class Decorators
 *
 * @example
 * ```typescript
 * import { generator } from "@decaf-ts/ui-decorators/plugin";
 *
 * @generator({ phase: "new-doclet" })
 * class AddStoriesHandler {}
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Author
 *   participant Decorator as @generator
 *   participant Metadata
 *   Author->>Decorator: @generator(options) on class
 *   activate Decorator
 *   Decorator->>Decorator: validate phase, explicit id, handler, order
 *   Decorator->>Decorator: build GeneratorContribution
 *   Decorator->>Metadata: set contributions metadata
 *   activate Metadata
 *   Metadata-->>Decorator: stored
 *   deactivate Metadata
 *   Decorator-->>Author: decorated class
 *   deactivate Decorator
 */
export function generator(options: GeneratorOptions) {
  return classContribution<GeneratorContribution>((target) => {
    const phase = nonEmptyString(
      options.phase,
      "phase",
      "generator"
    ) as GeneratorPhase;
    if (!GENERATOR_PHASES.includes(phase)) {
      throw new PluginError(
        `@generator requires "phase" to be one of ${GENERATOR_PHASES.join(", ")}`
      );
    }
    const handler =
      typeof options.handler === "undefined"
        ? (target as { name?: string })?.name ?? "generator"
        : nonEmptyString(options.handler, "handler", "generator");
    const id =
      typeof options.id === "undefined"
        ? `${phase}:${handler}`
        : nonEmptyString(options.id, "id", "generator");
    return {
      ...options,
      kind: "generator",
      id,
      phase,
      handler,
      order: optionalNumber(options.order, "order", "generator"),
    };
  });
}

/**
 * @description Returns all plugin contributions recorded on a class.
 * @summary Reads the class's contribution metadata and returns a shallow copy
 * so callers cannot mutate the stored list. Accepts either a constructor or an
 * instance (the instance's constructor is used).
 *
 * @param {object | Constructor} target Class constructor or instance to inspect.
 * @returns {PluginContribution[]} A copy of the recorded contributions, or an
 * empty array when none were recorded.
 * @function collectPluginContributions
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import {
 *   collectPluginContributions,
 *   panel,
 * } from "@decaf-ts/ui-decorators/plugin";
 *
 * @panel({ id: "inspector", slot: "sidebar" })
 * class InspectorPanel {}
 *
 * const contributions = collectPluginContributions(InspectorPanel);
 * console.log(contributions.map((entry) => entry.kind)); // ["panel"]
 * ```
 */
export function collectPluginContributions(
  target: object | Constructor
): PluginContribution[] {
  const constructor = (
    typeof target === "function" ? target : target.constructor
  ) as Constructor;
  const value = Metadata.get(constructor, CONTRIBUTIONS_KEY);
  return Array.isArray(value) ? (value as PluginContribution[]).slice() : [];
}

/**
 * @description Returns the plugin contributions of one kind recorded on a class.
 * @summary Filters {@link collectPluginContributions} by the literal `kind`,
 * narrowing the result to the matching contribution type.
 *
 * @template K The contribution kind to filter by.
 * @param {object | Constructor} target Class constructor or instance to inspect.
 * @param {K} kind Contribution kind to keep.
 * @returns {Array.<PluginContributionOfKind<K>>} Matching contributions, or an empty array.
 * @function getPluginContributions
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import {
 *   getPluginContributions,
 *   page,
 * } from "@decaf-ts/ui-decorators/plugin";
 *
 * @page({ path: "/demo" })
 * class DemoPage {}
 *
 * const pages = getPluginContributions(DemoPage, "page");
 * console.log(pages[0].path); // "/demo"
 * ```
 */
export function getPluginContributions<K extends PluginContributionKind>(
  target: object | Constructor,
  kind: K
): PluginContributionOfKind<K>[] {
  return collectPluginContributions(target).filter(
    (entry): entry is PluginContributionOfKind<K> => entry.kind === kind
  );
}

/**
 * @description Reports whether a class has any plugin contributions.
 * @summary Convenience wrapper over {@link collectPluginContributions} that
 * returns `true` when at least one contribution is recorded.
 *
 * @param {object | Constructor} target Class constructor or instance to inspect.
 * @returns {boolean} `true` if the class has one or more contributions.
 * @function isPluginDecorated
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import { isPluginDecorated, page } from "@decaf-ts/ui-decorators/plugin";
 *
 * @page({ path: "/demo" })
 * class DemoPage {}
 *
 * console.log(isPluginDecorated(DemoPage)); // true
 * ```
 */
export function isPluginDecorated(target: object | Constructor): boolean {
  return collectPluginContributions(target).length > 0;
}
