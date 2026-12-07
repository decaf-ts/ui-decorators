import {
  PLUGIN_API_VERSION,
  PLUGIN_CAPABILITIES,
  SUPPORTED_PLUGIN_API_VERSIONS,
  type PluginCapability,
  type SupportedPluginApiVersion,
} from "./constants";
import { PluginManifestError } from "./errors";

/**
 * @description Pattern a plugin id and dependency key must satisfy.
 * @summary Allows lowercase alphanumerics plus `.`, `_`, and `-`, and requires
 * the first character to be a lowercase alphanumeric. Matched against the
 * manifest `id` and each `dependsOn` key.
 *
 * @constant
 * @type {RegExp}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const PLUGIN_ID_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;

/**
 * @description Plugin section of a `package.json` manifest.
 * @summary The inner `decaf.plugin` object: the plugin's negotiated
 * `apiVersion`, its `id`, optional declared `capabilities`, and optional
 * `dependsOn` ranges keyed by plugin id.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginManifestEntry {
  /** Plugin API version; must be an integer supported by the host. */
  apiVersion: number;
  /** Plugin identifier matching {@link PLUGIN_ID_PATTERN}. */
  id: string;
  /** Capabilities the plugin declares; each must be a known capability. */
  capabilities?: PluginCapability[];
  /** Dependency ranges keyed by plugin id. */
  dependsOn?: Record<string, string>;
}

/**
 * @description Shape of a plugin's `package.json` manifest extension.
 * @summary Combines the package `name` with the `decaf.plugin` entry the host
 * reads to discover and validate the plugin. `decaf.plugin` is the only key
 * read; the legacy harness-namespaced plugin key is not supported.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface PluginManifest {
  /** Package name from `package.json`. */
  name: string;
  /** Decaf-specific manifest namespace. */
  decaf: {
    /** Plugin declaration consumed by the host. */
    plugin: PluginManifestEntry;
  };
}

/**
 * @description Normalized result of parsing a plugin manifest.
 * @summary Flattens {@link PluginManifest} into validated values, with optional
 * fields resolved to concrete defaults (`capabilities` to `[]`, `dependsOn` to
 * `{}`) and `apiVersion` narrowed to {@link SupportedPluginApiVersion}.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface ParsedPluginManifest {
  /** Package name. */
  name: string;
  /** Validated plugin id. */
  id: string;
  /** Validated, supported API version. */
  apiVersion: SupportedPluginApiVersion;
  /** Declared capabilities, empty when omitted. */
  capabilities: PluginCapability[];
  /** Dependency ranges, empty when omitted. */
  dependsOn: Record<string, string>;
}

const CAPABILITIES = new Set<string>(PLUGIN_CAPABILITIES);
const API_VERSIONS = new Set<number>(SUPPORTED_PLUGIN_API_VERSIONS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function requireRecord(value: unknown, field: string) {
  if (!isRecord(value)) {
    throw new PluginManifestError(`Plugin manifest "${field}" must be an object`);
  }
  return value;
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim().length) {
    throw new PluginManifestError(
      `Plugin manifest "${field}" must be a non-empty string`
    );
  }
  return value;
}

function readManifestInput(input: unknown): unknown {
  if (typeof input !== "string") return input;
  try {
    return JSON.parse(input);
  } catch (error) {
    throw new PluginManifestError(
      `Plugin manifest is not valid JSON: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

function readCapabilities(value: unknown): PluginCapability[] {
  if (typeof value === "undefined") return [];
  if (!Array.isArray(value)) {
    throw new PluginManifestError(
      `Plugin manifest "capabilities" must be an array`
    );
  }
  const capabilities: PluginCapability[] = [];
  for (const [index, entry] of value.entries()) {
    const capability = requireString(entry, `capabilities[${index}]`);
    if (!CAPABILITIES.has(capability)) {
      throw new PluginManifestError(
        `Plugin manifest capability "${capability}" is not supported`
      );
    }
    if (capabilities.includes(capability as PluginCapability)) {
      throw new PluginManifestError(
        `Plugin manifest capability "${capability}" is declared more than once`
      );
    }
    capabilities.push(capability as PluginCapability);
  }
  return capabilities;
}

function readDependsOn(value: unknown): Record<string, string> {
  if (typeof value === "undefined") return {};
  const record = requireRecord(value, "dependsOn");
  const entries: [string, string][] = [];
  for (const [key, range] of Object.entries(record)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new PluginManifestError(
        `Plugin manifest dependency "${key}" is not a valid plugin id`
      );
    }
    if (!PLUGIN_ID_PATTERN.test(key)) {
      throw new PluginManifestError(
        `Plugin manifest dependency "${key}" is not a valid plugin id`
      );
    }
    entries.push([key, requireString(range, `dependsOn.${key}`)]);
  }
  return Object.fromEntries(entries);
}

/**
 * @description Parses and validates a plugin manifest.
 * @summary Accepts an already-parsed object or a JSON string, then validates
 * the nested `decaf.plugin` entry: integer and supported `apiVersion`, `id`
 * matching {@link PLUGIN_ID_PATTERN}, optional capabilities that are known and
 * not duplicated, and optional dependency ranges whose keys are valid plugin
 * ids (prototype-polluting keys are rejected). `decaf.plugin` is the only key
 * read; a manifest without it is rejected with an actionable error that names
 * `decaf.plugin` and tells the author to move a legacy declaration there.
 * Throws on the first problem found.
 *
 * @param {unknown} input Manifest object or JSON string to parse.
 * @returns {ParsedPluginManifest} The normalized, validated manifest.
 * @throws {PluginManifestError} If the input is invalid JSON, missing required
 * fields (including `decaf.plugin`), uses an unsupported API version, declares
 * an unknown or duplicated capability, or has an invalid dependency key or
 * range.
 * @function parsePluginManifest
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import { parsePluginManifest } from "@decaf-ts/ui-decorators/plugin";
 *
 * const manifest = parsePluginManifest({
 *   name: "demo-plugin",
 *   decaf: {
 *     plugin: { apiVersion: 2, id: "demo", capabilities: ["panels"] },
 *   },
 * });
 *
 * console.log(manifest.id, manifest.apiVersion); // "demo" 2
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Caller
 *   participant Parser as parsePluginManifest
 *   participant Validator as field validators
 *   Caller->>Parser: parsePluginManifest(input)
 *   activate Parser
 *   Parser->>Parser: parse JSON when input is a string
 *   Parser->>Validator: validate name, decaf.plugin
 *   activate Validator
 *   Validator->>Validator: reject manifests without decaf.plugin
 *   Validator->>Validator: check apiVersion is supported
 *   Validator->>Validator: validate id against PLUGIN_ID_PATTERN
 *   Validator->>Validator: validate capabilities and dependsOn
 *   Validator-->>Parser: normalized fields or PluginManifestError
 *   deactivate Validator
 *   Parser-->>Caller: ParsedPluginManifest
 *   deactivate Parser
 */
export function parsePluginManifest(input: unknown): ParsedPluginManifest {
  const manifest = requireRecord(readManifestInput(input), "manifest");
  const name = requireString(manifest.name, "name");
  const decaf = requireRecord(manifest.decaf, "decaf");
  if (typeof decaf.plugin === "undefined") {
    throw new PluginManifestError(
      `Plugin manifest "decaf.plugin" is required; move any legacy plugin declaration to "decaf.plugin" (the only supported key)`
    );
  }
  const entry = requireRecord(decaf.plugin, "decaf.plugin");

  const apiVersion = entry.apiVersion;
  if (typeof apiVersion !== "number" || !Number.isInteger(apiVersion)) {
    throw new PluginManifestError(
      `Plugin manifest "apiVersion" must be an integer`
    );
  }
  if (!API_VERSIONS.has(apiVersion)) {
    throw new PluginManifestError(
      `Plugin manifest apiVersion ${apiVersion} is not supported (expected ${PLUGIN_API_VERSION})`
    );
  }

  const id = requireString(entry.id, "id");
  if (!PLUGIN_ID_PATTERN.test(id)) {
    throw new PluginManifestError(
      `Plugin manifest id "${id}" must match ${PLUGIN_ID_PATTERN}`
    );
  }

  return {
    name,
    id,
    apiVersion: apiVersion as SupportedPluginApiVersion,
    capabilities: readCapabilities(entry.capabilities),
    dependsOn: readDependsOn(entry.dependsOn),
  };
}

/**
 * @description Type guard for a plugin manifest.
 * @summary Attempts to parse the input with {@link parsePluginManifest}; returns
 * `true` when parsing succeeds and `false` when it raises a
 * {@link PluginManifestError}. Unexpected errors are rethrown unchanged.
 *
 * @param {unknown} input Value to test.
 * @returns {boolean} `true` if the input is a valid {@link PluginManifest}.
 * @throws {Error} Any error that is not a {@link PluginManifestError}.
 * @function isPluginManifest
 * @memberOf module:ui-decorators.plugin
 *
 * @example
 * ```typescript
 * import { isPluginManifest } from "@decaf-ts/ui-decorators/plugin";
 *
 * const candidate: unknown = {
 *   name: "demo-plugin",
 *   decaf: { plugin: { apiVersion: 2, id: "demo" } },
 * };
 *
 * if (isPluginManifest(candidate)) {
 *   console.log(candidate.decaf.plugin.id);
 * }
 * ```
 */
export function isPluginManifest(input: unknown): input is PluginManifest {
  try {
    parsePluginManifest(input);
    return true;
  } catch (error) {
    if (error instanceof PluginManifestError) return false;
    throw error;
  }
}
