import { PLUGIN_API_VERSION, PLUGIN_CONTRIBUTION_KINDS } from "./constants";
import { PluginError } from "./errors";
import type {
  AnyPluginContribution,
  ContributionKindDefinition,
  ContributionKindRegistry,
  PluginDisposable,
} from "./types";

/**
 * @description Validates a contribution kind discriminator.
 * @param {unknown} kind Kind value to validate.
 * @returns {string} The validated, non-empty kind.
 * @throws {PluginError} When the kind is not a non-empty string.
 * @function requireKind
 * @memberOf module:ui-decorators.plugin
 */
function requireKind(kind: unknown): string {
  if (typeof kind !== "string" || !kind.trim().length) {
    throw new PluginError("Contribution kind must be a non-empty string");
  }
  return kind;
}

/**
 * @description Default in-memory {@link ContributionKindRegistry}.
 * @summary Seeds the six base UI kinds at the current {@link PLUGIN_API_VERSION}
 * and lets downstream packages register their own kinds. Every registration is
 * reversible through the returned disposer, which restores the previously
 * registered descriptor for that kind.
 * @class DefaultContributionKindRegistry
 * @implements {ContributionKindRegistry}
 * @memberOf module:ui-decorators.plugin
 */
class DefaultContributionKindRegistry implements ContributionKindRegistry {
  private readonly definitions = new Map<string, ContributionKindDefinition>();

  /**
   * @description Creates a registry seeded with the base UI kinds.
   * @param {string[]} [baseKinds=PLUGIN_CONTRIBUTION_KINDS] Kinds registered as base kinds.
   * @memberOf DefaultContributionKindRegistry
   */
  constructor(baseKinds: readonly string[] = PLUGIN_CONTRIBUTION_KINDS) {
    for (const kind of baseKinds) {
      this.definitions.set(kind, {
        kind,
        base: true,
        version: PLUGIN_API_VERSION,
      });
    }
  }

  /**
   * @description Registers or replaces a contribution kind descriptor.
   * @param {ContributionKindDefinition} definition Kind descriptor to register.
   * @returns {PluginDisposable} Callback that restores the previous entry.
   * @throws {PluginError} When the definition is missing or its kind is empty.
   * @memberOf DefaultContributionKindRegistry
   */
  register(definition: ContributionKindDefinition): PluginDisposable {
    if (!definition || typeof definition !== "object") {
      throw new PluginError("A contribution kind definition object is required");
    }
    const kind = requireKind(definition.kind);
    const normalized: ContributionKindDefinition = {
      ...definition,
      kind,
      version: definition.version ?? PLUGIN_API_VERSION,
    };
    const previous = this.definitions.get(kind);
    this.definitions.set(kind, normalized);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      if (this.definitions.get(kind) !== normalized) return;
      if (previous) this.definitions.set(kind, previous);
      else this.definitions.delete(kind);
    };
  }

  /**
   * @description Registers several kind descriptors at once.
   * @param {ContributionKindDefinition[]} definitions Kind descriptors to register.
   * @returns {PluginDisposable} Callback that restores every previous entry.
   * @throws {PluginError} When `definitions` is not an array.
   * @memberOf DefaultContributionKindRegistry
   */
  registerMany(definitions: ContributionKindDefinition[]): PluginDisposable {
    if (!Array.isArray(definitions)) {
      throw new PluginError("registerMany requires an array of kind definitions");
    }
    const disposers = definitions.map((definition) =>
      this.register(definition)
    );
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      for (let index = disposers.length - 1; index >= 0; index -= 1) {
        disposers[index]();
      }
    };
  }

  /**
   * @description Reports whether a kind is registered.
   * @param {string} kind Kind to check.
   * @returns {boolean} `true` when registered.
   * @memberOf DefaultContributionKindRegistry
   */
  has(kind: string): boolean {
    return this.definitions.has(kind);
  }

  /**
   * @description Resolves a registered kind descriptor.
   * @param {string} kind Kind to resolve.
   * @returns {ContributionKindDefinition | undefined} The descriptor, or `undefined`.
   * @memberOf DefaultContributionKindRegistry
   */
  resolve(kind: string): ContributionKindDefinition | undefined {
    return this.definitions.get(kind);
  }

  /**
   * @description Lists the registered kind names.
   * @returns {string[]} Registered kinds, sorted ascending.
   * @memberOf DefaultContributionKindRegistry
   */
  kinds(): string[] {
    return [...this.definitions.keys()].sort();
  }

  /**
   * @description Reports whether a kind is unregistered (inert).
   * @param {string} kind Kind to check.
   * @returns {boolean} `true` when the kind is unknown to this registry.
   * @memberOf DefaultContributionKindRegistry
   */
  isInert(kind: string): boolean {
    return !this.definitions.has(kind);
  }

  /**
   * @description Splits contributions into registered and inert groups.
   * @summary Unknown kinds are returned as inert rather than discarded, so
   * hosts can decide how to surface or skip them.
   * @template T Contribution type.
   * @param {T[]} contributions Contributions to partition.
   * @returns {Object} Partitioned contributions as `{ known, inert }`.
   * @memberOf DefaultContributionKindRegistry
   */
  partition<T extends AnyPluginContribution>(
    contributions: T[]
  ): { known: T[]; inert: T[] } {
    const known: T[] = [];
    const inert: T[] = [];
    for (const contribution of contributions ?? []) {
      if (this.has(contribution.kind)) known.push(contribution);
      else inert.push(contribution);
    }
    return { known, inert };
  }
}

/**
 * @description Creates a {@link ContributionKindRegistry} seeded with the base
 * UI kinds, plus any extra kinds supplied.
 * @param {string[]} [baseKinds=PLUGIN_CONTRIBUTION_KINDS] Kinds to register as base kinds.
 * @returns {ContributionKindRegistry} A new registry instance.
 * @function createContributionKindRegistry
 * @memberOf module:ui-decorators.plugin
 */
export function createContributionKindRegistry(
  baseKinds: readonly string[] = PLUGIN_CONTRIBUTION_KINDS
): ContributionKindRegistry {
  return new DefaultContributionKindRegistry(baseKinds);
}

/**
 * @description Default {@link ContributionKindRegistry} implementation, exported
 * for callers that need the concrete class.
 * @memberOf module:ui-decorators.plugin
 */
export { DefaultContributionKindRegistry };
