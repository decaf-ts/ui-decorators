import type {
  FlowPhase,
  GeneratorPhase,
  PanelLayer,
  PanelPointerEvents,
  PanelWidth,
  PluginContributionKind,
} from "./constants";

/**
 * @description Fields shared by every plugin contribution.
 * @summary Base contract for all contribution kinds. Each concrete contribution
 * adds a literal `kind` plus kind-specific fields, and is identified by a
 * combination of `kind` and `id` so registering the same contribution twice
 * replaces the previous entry instead of duplicating it.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginContributionBase {
  /** The concrete contribution kind; narrowed by each sub-interface. */
  readonly kind: PluginContributionKind;
  /** Stable identifier, unique per contribution kind. */
  id: string;
  /** Identifier of the plugin that contributed this entry. */
  pluginId?: string;
  /** Optional ordering hint; lower values are applied earlier. */
  order?: number;
  /**
   * Human-readable title or locale key shown to users when the host renders this
   * contribution (for example a panel header or page heading). New
   * contributions must declare it; the host falls back to `label` then `id`.
   */
  title?: string;
  /**
   * Short human-readable label or locale key used in generated plugin READMEs and catalogues
   * when a title is not supplied.
   */
  label?: string;
  /**
   * One-or-two sentence description or locale key of what this contribution does once the
   * owning plugin is enabled. New contributions must declare it; the host
   * records an explicit missing-description marker when it is absent so the
   * generated plugin README never drops an entry.
   */
  description?: string;
  /**
   * Optional hint or locale key describing how a user reaches this contribution (route,
   * panel slot, command id, tool/skill name, or API path). The host derives a
   * value from kind-specific fields when it is omitted.
   */
  location?: string;
}

/**
 * @description Pixel offsets used to place a panel contribution.
 * @summary Each side is optional and expressed in CSS pixels; omitted sides
 * fall back to the host's default placement for the panel slot.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PanelPlacement {
  /** Distance in pixels from the top edge. */
  top?: number;
  /** Distance in pixels from the right edge. */
  right?: number;
  /** Distance in pixels from the bottom edge. */
  bottom?: number;
  /** Distance in pixels from the left edge. */
  left?: number;
}

/**
 * @description Optional targeting predicate for a panel contribution.
 * @summary Restricts where a panel is mounted beyond its `slot`. Each provided
 * array is a set of literal matches; omitting an entry leaves that dimension
 * unscoped. `routes` targets route paths, `kinds` targets page/symbol kinds,
 * and `tags` targets free-form tags exposed by the host. Hosts that do not
 * understand scope keep appending the panel as before.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PanelScope {
  /** Route paths the panel applies to. */
  routes?: string[];
  /** Page or symbol kinds the panel applies to. */
  kinds?: string[];
  /** Free-form tags the panel applies to. */
  tags?: string[];
}

/**
 * @description Contribution that mounts a panel into a host slot.
 * @summary Describes where and how a panel is rendered: the target `slot`,
 * optional sizing, layering, placement, and treating the `component` as the
 * component to render. Registered with the `@panel` decorator. `replaces` and
 * `scope` are optional, additive targeting hints: a host may use `replaces` to
 * override a built-in panel with the same name in the same slot, and `scope`
 * to limit mounting to matching routes, kinds, or tags. Hosts that ignore them
 * keep appending panels exactly as before.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface PanelContribution extends PluginContributionBase {
  /** Literal discriminant for panel contributions. */
  readonly kind: "panel";
  /** Host slot the panel is mounted into. */
  slot: string;
  /**
   * Name/id of a built-in panel in the same slot that this contribution
   * replaces instead of appending beside it.
   */
  replaces?: string;
  /** Optional route/kind/tag targeting predicate. */
  scope?: PanelScope;
  /** Human-readable panel title. */
  title?: string;
  /** Relative weight used by the host to order panels in the same slot. */
  weight?: number;
  /** Named preset or custom CSS width. */
  width?: PanelWidth;
  /** Stacking layer relative to host content. */
  layer?: PanelLayer;
  /** Explicit pixel offsets for the panel. */
  position?: PanelPlacement;
  /** Stacking order within the chosen layer. */
  z?: number;
  /** Whether the host may collapse the panel. */
  collapsible?: boolean;
  /** Whether the user may move the panel. */
  movable?: boolean;
  /** Whether the panel captures or passes through pointer events. */
  pointerEvents?: PanelPointerEvents;
  /** Component identifier to render; defaults to the decorated class name. */
  component?: string;
  /** Arbitrary props forwarded to the rendered component. */
  props?: Record<string, unknown>;
}

/**
 * @description Contribution that registers an application page.
 * @summary Maps a route `path` to a component. The contribution `id` defaults
 * to the path when not supplied. Registered with the `@page` decorator.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface PageContribution extends PluginContributionBase {
  /** Literal discriminant for page contributions. */
  readonly kind: "page";
  /** Route path served by this page. */
  path: string;
  /** Human-readable page title. */
  title?: string;
  /** Component identifier to render; defaults to the decorated class name. */
  component?: string;
  /** Arbitrary props forwarded to the rendered component. */
  props?: Record<string, unknown>;
}

/**
 * @description Contribution that runs a step during a lifecycle phase.
 * @summary Pairs a {@link FlowPhase} with a component to execute. The
 * contribution `id` defaults to `${phase}:${component}` when not supplied.
 * Registered with the `@flow` decorator.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface FlowStepContribution extends PluginContributionBase {
  /** Literal discriminant for flow contributions. */
  readonly kind: "flow";
  /** Lifecycle phase in which the step runs. */
  phase: FlowPhase;
  /** Component identifier to run; defaults to the decorated class name. */
  component?: string;
  /** Arbitrary props forwarded to the rendered component. */
  props?: Record<string, unknown>;
}

/**
 * @description Contribution that adds a theme to the host.
 * @summary Declares a theme `name` and the stylesheets that implement it. The
 * contribution `id` defaults to the theme name. Registered with the `@theme`
 * decorator.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface ThemeContribution extends PluginContributionBase {
  /** Literal discriminant for theme contributions. */
  readonly kind: "theme";
  /** Theme name the host exposes to users. */
  name: string;
  /** Non-empty list of stylesheet URLs or asset identifiers. */
  stylesheets: string[];
}

/**
 * @description Contribution that adds a locale namespace.
 * @summary Declares a translation `namespace` and the files that provide its
 * messages. The contribution `id` defaults to the namespace. Registered with
 * the `@locale` decorator.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface LocaleNamespaceContribution extends PluginContributionBase {
  /** Literal discriminant for locale contributions. */
  readonly kind: "locale";
  /** Translation namespace these files populate. */
  namespace: string;
  /** Non-empty list of locale file URLs or asset identifiers. */
  files: string[];
}

/**
 * @description Contribution that runs a handler during a build-time phase.
 * @summary Pairs a {@link GeneratorPhase} with a `handler` id that the host
 * resolves against the plugin's exported handlers. Generator contributions are
 * collected like any other kind; a host that does build-time generation runs
 * the referenced handler at the matching phase. The contribution `id` defaults
 * to `${phase}:${handler}` when not supplied. Registered with the `@generator`
 * decorator.
 *
 * @interface
 * @extends PluginContributionBase
 * @memberOf module:ui-decorators.plugin
 */
export interface GeneratorContribution extends PluginContributionBase {
  /** Literal discriminant for generator contributions. */
  readonly kind: "generator";
  /** Build-time phase in which the handler runs. */
  phase: GeneratorPhase;
  /** Identifier of the handler the host invokes; defaults to the class name. */
  handler: string;
  /** Arbitrary props forwarded to the handler. */
  props?: Record<string, unknown>;
}

/**
 * @description Any contribution a front-end plugin can register.
 * @summary Discriminated union of all concrete contribution interfaces,
 * narrowed by the literal `kind` field.
 *
 * @typedef {Object} PluginContribution
 * @memberOf module:ui-decorators.plugin
 */
export type PluginContribution =
  | PanelContribution
  | PageContribution
  | FlowStepContribution
  | ThemeContribution
  | LocaleNamespaceContribution
  | GeneratorContribution;

/**
 * @description Narrows {@link PluginContribution} to one contribution kind.
 * @summary Compile-time helper that extracts the union member whose literal
 * `kind` equals `K`, so registry lookups are typed by kind.
 *
 * @template K The contribution kind to extract.
 * @typedef {Object} PluginContributionOfKind
 * @memberOf module:ui-decorators.plugin
 */
export type PluginContributionOfKind<K extends PluginContributionKind> =
  Extract<PluginContribution, { kind: K }>;

/**
 * @description Function that releases a registration.
 * @summary Idempotent teardown callback returned by every registration and
 * effect API; calling it removes or undoes the associated work.
 *
 * @typedef {function(): void} PluginDisposable
 * @memberOf module:ui-decorators.plugin
 */
export type PluginDisposable = () => void;

/**
 * @description Minimal publish/subscribe bus exposed to plugins.
 * @summary Host-provided event bus. Handlers are registered per channel and
 * return a {@link PluginDisposable} for removal; `emit` delivers a payload to
 * all handlers currently subscribed to the channel.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginEventBus {
  /**
   * @description Subscribes to a channel.
   * @template T Payload type delivered to the handler.
   * @param {string} channel Channel name to listen on.
   * @param {function(string, T): void} handler Callback invoked per emission.
   * @returns {PluginDisposable} Callback that removes the subscription.
   */
  on<T = unknown>(
    channel: string,
    handler: (payload: T) => void
  ): PluginDisposable;
  /**
   * @description Removes a previously registered handler.
   * @template T Payload type used when the handler was registered.
   * @param {string} channel Channel the handler was registered on.
   * @param {function(string, T): void} handler Handler to remove.
   * @returns {void}
   */
  off<T = unknown>(channel: string, handler: (payload: T) => void): void;
  /**
   * @description Publishes a payload to a channel.
   * @template T Payload type being emitted.
   * @param {string} channel Channel to emit on.
   * @param {T} payload Payload passed to every subscribed handler.
   * @returns {void}
   */
  emit<T = unknown>(channel: string, payload: T): void;
}

/**
 * @description Registry used to add contributions at runtime.
 * @summary Host-provided registry with a generic `register` plus typed helpers
 * for each contribution kind. Every method returns a {@link PluginDisposable}
 * that unregisters the entry.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginContributionRegistry {
  /**
   * @description Registers any contribution; the kind is taken from its field.
   * @param {AnyPluginContribution} contribution Contribution to register.
   * @returns {PluginDisposable} Callback that unregisters the contribution.
   */
  register(contribution: AnyPluginContribution): PluginDisposable;
  /** Optional open-kind registry describing the kinds the host accepts. */
  readonly kinds?: ContributionKindRegistry;
  /**
   * @description Registers a panel contribution.
   * @param {PanelContribution} contribution Panel to register.
   * @returns {PluginDisposable} Callback that unregisters the panel.
   */
  registerPanel(contribution: PanelContribution): PluginDisposable;
  /**
   * @description Registers a page contribution.
   * @param {PageContribution} contribution Page to register.
   * @returns {PluginDisposable} Callback that unregisters the page.
   */
  registerPage(contribution: PageContribution): PluginDisposable;
  /**
   * @description Registers a flow step contribution.
   * @param {FlowStepContribution} contribution Flow step to register.
   * @returns {PluginDisposable} Callback that unregisters the flow step.
   */
  registerFlowStep(contribution: FlowStepContribution): PluginDisposable;
  /**
   * @description Registers a theme contribution.
   * @param {ThemeContribution} contribution Theme to register.
   * @returns {PluginDisposable} Callback that unregisters the theme.
   */
  registerTheme(contribution: ThemeContribution): PluginDisposable;
  /**
   * @description Registers a locale namespace contribution.
   * @param {LocaleNamespaceContribution} contribution Locale namespace to register.
   * @returns {PluginDisposable} Callback that unregisters the locale namespace.
   */
  registerLocaleNamespace(
    contribution: LocaleNamespaceContribution
  ): PluginDisposable;
  /**
   * @description Registers a build-time generator contribution.
   * @param {GeneratorContribution} contribution Generator to register.
   * @returns {PluginDisposable} Callback that unregisters the generator.
   */
  registerGenerator(contribution: GeneratorContribution): PluginDisposable;
}

/**
 * @description Runtime context handed to a plugin's `setup` function.
 * @summary Exposes the plugin identity, negotiated API version, event bus, and
 * contribution registry, plus helpers to register cleanup effects and optional
 * services. Effects are disposed when the plugin is torn down.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginContext {
  /** Identifier of the plugin being set up. */
  readonly pluginId: string;
  /** API version negotiated for this plugin. */
  readonly apiVersion: number;
  /** Host event bus for cross-plugin communication. */
  readonly bus: PluginEventBus;
  /** Registry for panels, pages, flow steps, themes, locales, and generators. */
  readonly registry: PluginContributionRegistry;
  /** Open-kind registry describing the contribution kinds the host accepts. */
  readonly kinds?: ContributionKindRegistry;
  /**
   * @description Registers a cleanup effect.
   * @param {PluginDisposable} dispose Callback invoked when the plugin unloads.
   * @returns {void}
   */
  effect(dispose: PluginDisposable): void;
  /**
   * @description Registers a service under a key, when the host supports it.
   * @template T Service value type.
   * @param {string} key Service key.
   * @param {T} service Service instance to expose.
   * @returns {PluginDisposable} Callback that unregisters the service.
   */
  registerService?<T = unknown>(key: string, service: T): PluginDisposable;
}

/**
 * @description Value a plugin's `setup` may return.
 * @summary `setup` may be synchronous or asynchronous and may optionally return
 * a {@link PluginDisposable} that the host invokes during teardown.
 *
 * @typedef {Object} PluginSetupResult
 * @memberOf module:ui-decorators.plugin
 */
export type PluginSetupResult =
  void | PluginDisposable | Promise<void | PluginDisposable>;

/**
 * @description Declarative definition of a front-end plugin.
 * @summary A plugin is a stable `id`, an optional `apiVersion` (defaulting to
 * {@link PLUGIN_API_VERSION}), and a `setup` function that receives a
 * {@link PluginContext}. Wrap literals with `definePlugin` to validate them.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginDefinition {
  /** Stable, non-empty plugin identifier. */
  id: string;
  /** API version the plugin targets; defaults to the current version. */
  apiVersion?: number;
  /**
   * @description Sets the plugin up against the host.
   * @param {PluginContext} context Runtime context for this plugin.
   * @returns {PluginSetupResult} Optional teardown handle or a promise of one.
   */
  setup(context: PluginContext): PluginSetupResult;
}

/**
 * @description Groups multiple plugins under one installable bundle.
 * @summary A bundle has a non-empty `name` and a `register` function that
 * receives the shared host context. Wrap literals with `defineBundle` to
 * validate them.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginBundle {
  /** Non-empty bundle name. */
  name: string;
  /**
   * @description Registers the bundle's plugins with the host.
   * @param {PluginContext} context Runtime context shared by the bundle.
   * @returns {void | Promise<void>} Resolves once registration completes.
   */
  register(context: PluginContext): void | Promise<void>;
}

/**
 * @description Generic, open contribution envelope for downstream kinds.
 * @summary The base contract ships six UI contribution kinds. Domain kinds
 * (command, board source, inspector tab, chat card, and so on) are defined by
 * downstream packages and carried through this envelope: a stable `kind`
 * string, an `id`, and a kind-specific `data` payload. Hosts that do not know
 * a kind keep the envelope inert instead of failing.
 *
 * @interface
 * @template K Contribution kind discriminator.
 * @template P Kind-specific payload shape.
 * @memberOf module:ui-decorators.plugin
 */
export interface Contribution<
  K extends string = string,
  P = Record<string, unknown>,
> {
  /** Open contribution kind; validated against a {@link ContributionKindRegistry}. */
  readonly kind: K;
  /** Stable identifier, unique per contribution kind within a plugin. */
  id: string;
  /** Identifier of the plugin that contributed this entry. */
  pluginId?: string;
  /** Optional ordering hint; lower values are applied earlier. */
  order?: number;
  /** Optional human-readable title for the contribution. */
  title?: string;
  /** Optional short label used in generated catalogues. */
  label?: string;
  /** Optional description of what the contribution does. */
  description?: string;
  /** Optional hint describing how to reach the contribution. */
  location?: string;
  /** Kind-specific payload. */
  data: P;
}

/**
 * @description A contribution envelope with an unbounded payload.
 * @typedef {Contribution<string, Record<string, unknown>>} OpenContribution
 * @memberOf module:ui-decorators.plugin
 */
export type OpenContribution = Contribution<string, Record<string, unknown>>;

/**
 * @description Any contribution a host may receive.
 * @summary Union of the six base UI contributions and the open {@link
 * OpenContribution} envelope. Hosts register these through
 * {@link PluginContributionRegistry.register} and skip envelopes whose kind is
 * not in their {@link ContributionKindRegistry}.
 * @typedef {PluginContribution | OpenContribution} AnyPluginContribution
 * @memberOf module:ui-decorators.plugin
 */
export type AnyPluginContribution = PluginContribution | OpenContribution;

/**
 * @description Descriptor of one contribution kind a host accepts.
 * @summary Kinds are registered as data. The six base UI kinds are registered
 * by default; downstream packages register their domain kinds. An unregistered
 * kind is inert: the host stores or ignores the envelope without erroring.
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface ContributionKindDefinition<K extends string = string> {
  /** Kind discriminator. */
  readonly kind: K;
  /** Contract version of this kind; defaults to {@link PLUGIN_API_VERSION}. */
  readonly version?: number;
  /** Whether the kind is one of the six base UI kinds. */
  readonly base?: boolean;
  /** Optional human-readable description of the kind. */
  readonly description?: string;
}

/**
 * @description Registry of the contribution kinds a host accepts.
 * @summary Tracks known kind descriptors and partitions incoming
 * contributions into known versus inert. Unknown kinds never throw; they are
 * reported as inert so hosts can skip them.
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface ContributionKindRegistry {
  /**
   * @description Registers or replaces a contribution kind descriptor.
   * @param {ContributionKindDefinition} definition Kind to register.
   * @returns {PluginDisposable} Callback that restores the previous entry.
   */
  register(definition: ContributionKindDefinition): PluginDisposable;
  /**
   * @description Registers several kind descriptors at once.
   * @param {ContributionKindDefinition[]} definitions Kinds to register.
   * @returns {PluginDisposable} Callback that restores every previous entry.
   */
  registerMany(definitions: ContributionKindDefinition[]): PluginDisposable;
  /** @description Reports whether a kind is registered. */
  has(kind: string): boolean;
  /** @description Resolves a registered kind descriptor, if any. */
  resolve(kind: string): ContributionKindDefinition | undefined;
  /** @description Registered kind names, sorted. */
  kinds(): string[];
  /** @description Reports whether a kind is unregistered (inert). */
  isInert(kind: string): boolean;
  /**
   * @description Splits contributions into registered and inert groups.
   * @template T Contribution type.
   * @param {T[]} contributions Contributions to partition.
   * @returns {Object} Partitioned contributions as `{ known, inert }`.
   */
  partition<T extends AnyPluginContribution>(
    contributions: T[]
  ): {
    known: T[];
    inert: T[];
  };
}
