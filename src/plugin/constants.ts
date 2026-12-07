/**
 * @description Current version of the standalone plugin API contract.
 * @summary Integer version negotiated between the host and a plugin. A plugin
 * declaring a version that is not present in `SUPPORTED_PLUGIN_API_VERSIONS`
 * is rejected by the host during manifest validation.
 *
 * @constant
 * @type {number}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PLUGIN_API_VERSION = 2 as const;

/**
 * @description Plugin API versions the host can load.
 * @summary Ordered list of accepted `apiVersion` values. Keep this in sync with
 * {@link PLUGIN_API_VERSION}; a manifest whose `apiVersion` is absent from this
 * list is unsupported.
 *
 * @constant
 * @type {number[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const SUPPORTED_PLUGIN_API_VERSIONS = [2] as const;

/**
 * @description A plugin API version accepted by the host.
 * @summary Union of the literal values in {@link SUPPORTED_PLUGIN_API_VERSIONS},
 * derived at compile time so the accepted set has a single source of truth.
 *
 * @typedef {number} SupportedPluginApiVersion
 * @memberOf module:ui-decorators.plugin
 */
export type SupportedPluginApiVersion =
  (typeof SUPPORTED_PLUGIN_API_VERSIONS)[number];

/**
 * @description Keys used to store plugin data in Decaf metadata.
 * @summary Namespace object grouping the metadata keys that back the plugin
 * decorators and contribution registry. `REFLECT` is the top-level reflection
 * key and `CONTRIBUTIONS` is the nested key holding a class's contribution list.
 *
 * @typedef {Object} PluginKeys
 * @property {string} REFLECT Top-level metadata reflection key for plugin data.
 * @property {string} CONTRIBUTIONS Nested metadata key for contributions.
 * @memberOf module:ui-decorators.plugin
 */
export const PLUGIN_KEYS = {
  REFLECT: "plugin",
  CONTRIBUTIONS: "contributions",
} as const;

/**
 * @description Contribution kinds a front-end plugin can register.
 * @summary The allowed values of {@link PluginContributionKind}: `panel`,
 * `page`, `flow`, `theme`, `locale`, and `generator`. Each kind maps to a
 * dedicated contribution interface and registration helper.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PLUGIN_CONTRIBUTION_KINDS = [
  "panel",
  "page",
  "flow",
  "theme",
  "locale",
  "generator",
] as const;

/**
 * @description Kind of a front-end plugin contribution.
 * @summary Union of the literal values in {@link PLUGIN_CONTRIBUTION_KINDS}.
 * Used to narrow {@link PluginContribution} to a concrete contribution type.
 *
 * @typedef {("panel" | "page" | "flow" | "theme" | "locale" | "generator")} PluginContributionKind
 * @memberOf module:ui-decorators.plugin
 */
export type PluginContributionKind =
  (typeof PLUGIN_CONTRIBUTION_KINDS)[number];

/**
 * @description Capabilities a plugin can declare in its manifest.
 * @summary The accepted values of {@link PluginCapability}. Capabilities are
 * descriptive and are validated against this list during manifest parsing;
 * unknown or duplicated capabilities cause the manifest to be rejected.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PLUGIN_CAPABILITIES = [
  "panels",
  "pages",
  "flow",
  "theme",
  "i18n",
  "llm-provider",
  "tools",
  "models",
  "assets",
  "services",
  "controllers",
  "skills",
  "events",
  "generator",
  "docs",
] as const;

/**
 * @description Capability declared by a plugin manifest.
 * @summary Union of the literal values in {@link PLUGIN_CAPABILITIES}.
 *
 * @typedef {string} PluginCapability
 * @memberOf module:ui-decorators.plugin
 */
export type PluginCapability = (typeof PLUGIN_CAPABILITIES)[number];

/**
 * @description Lifecycle phases in which a flow contribution can run.
 * @summary The allowed values of {@link FlowPhase}. Phases cover application
 * boot (`boot-before`, `boot-after`), home rendering (`before-home`,
 * `after-home`), session boundaries (`session-start`, `session-end`), and
 * teardown (`shutdown`).
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const FLOW_PHASES = [
  "boot-before",
  "boot-after",
  "before-home",
  "after-home",
  "session-start",
  "session-end",
  "shutdown",
] as const;

/**
 * @description Lifecycle phase for a flow contribution.
 * @summary Union of the literal values in {@link FLOW_PHASES}.
 *
 * @typedef {string} FlowPhase
 * @memberOf module:ui-decorators.plugin
 */
export type FlowPhase = (typeof FLOW_PHASES)[number];

/**
 * @description Build-time phases in which a generator contribution can run.
 * @summary The allowed values of {@link GeneratorPhase}. Phases mirror the
 * document generator pipeline: `before-parse` runs before source is parsed,
 * `new-doclet` runs once per produced doclet, and `after-parse` runs after the
 * full parse completes.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const GENERATOR_PHASES = [
  "before-parse",
  "new-doclet",
  "after-parse",
] as const;

/**
 * @description Build-time phase for a generator contribution.
 * @summary Union of the literal values in {@link GENERATOR_PHASES}.
 *
 * @typedef {("before-parse" | "new-doclet" | "after-parse")} GeneratorPhase
 * @memberOf module:ui-decorators.plugin
 */
export type GeneratorPhase = (typeof GENERATOR_PHASES)[number];

/**
 * @description Stacking layers available to a panel contribution.
 * @summary The allowed values of {@link PanelLayer}: `content` (normal flow),
 * `over` (above content), and `under` (behind content).
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PANEL_LAYERS = ["content", "over", "under"] as const;

/**
 * @description Stacking layer for a panel contribution.
 * @summary Union of the literal values in {@link PANEL_LAYERS}.
 *
 * @typedef {("content" | "over" | "under")} PanelLayer
 * @memberOf module:ui-decorators.plugin
 */
export type PanelLayer = (typeof PANEL_LAYERS)[number];

/**
 * @description Named width presets for a panel contribution.
 * @summary The allowed preset values of {@link PanelWidthPreset}: `auto` sizes
 * to content, while `sm`, `md`, and `lg` map to host-defined sizes.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PANEL_WIDTH_PRESETS = ["auto", "sm", "md", "lg"] as const;

/**
 * @description Named width preset for a panel contribution.
 * @summary Union of the literal values in {@link PANEL_WIDTH_PRESETS}.
 *
 * @typedef {("auto" | "sm" | "md" | "lg")} PanelWidthPreset
 * @memberOf module:ui-decorators.plugin
 */
export type PanelWidthPreset = (typeof PANEL_WIDTH_PRESETS)[number];

export type PanelWidth = PanelWidthPreset | (string & {});

/**
 * @description Pointer-event behaviour for a panel contribution.
 * @summary The allowed values of {@link PanelPointerEvents}: `auto` lets the
 * panel receive pointer events, while `none` makes it click-through so
 * underlying content stays interactive.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PANEL_POINTER_EVENTS = ["auto", "none"] as const;

/**
 * @description Pointer-event behaviour for a panel contribution.
 * @summary Union of the literal values in {@link PANEL_POINTER_EVENTS}.
 *
 * @typedef {("auto" | "none")} PanelPointerEvents
 * @memberOf module:ui-decorators.plugin
 */
export type PanelPointerEvents = (typeof PANEL_POINTER_EVENTS)[number];

/**
 * @description Width of a panel contribution.
 * @summary Either a named preset (see {@link PanelWidthPreset}) or a custom CSS
 * width string such as `"320px"` or `"40%"`. The `(string & {})` arm keeps
 * editor autocomplete for the presets while still accepting any string.
 *
 * @typedef {string} PanelWidth
 * @memberOf module:ui-decorators.plugin
 */
