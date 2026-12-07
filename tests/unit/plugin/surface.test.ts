/**
 * @module ui-decorators/tests/unit/plugin/surface.test
 * @summary Unit coverage for the public `./plugin` surface and the
 * `definePlugin` / `defineBundle` helpers: the module re-exports the plugin
 * decorators (including `@generator`), manifest parser and the pre-existing UI
 * event decorators, and the definition helpers validate their input and
 * default `apiVersion` to 2.
 */

import { it } from "@decaf-ts/for-testing";
import * as sourcePlugin from "../../../src/plugin";
import {
  defineBundle,
  definePlugin,
  flow,
  generator,
  locale,
  page,
  panel,
  parsePluginManifest,
  PluginError,
  theme,
  uion,
  uionclick,
  uionrender,
} from "@decaf-ts/ui-decorators/plugin";
import type {
  PluginBundle,
  PluginContext,
  PluginDefinition,
} from "@decaf-ts/ui-decorators/plugin";

const PLUGIN_API_VERSION = sourcePlugin.PLUGIN_API_VERSION;

describe("public ./plugin surface", () => {
  it("re-exports the plugin decorators and manifest parser", () => {
    expect(typeof panel).toBe("function");
    expect(typeof page).toBe("function");
    expect(typeof flow).toBe("function");
    expect(typeof theme).toBe("function");
    expect(typeof locale).toBe("function");
    expect(typeof generator).toBe("function");
    expect(typeof parsePluginManifest).toBe("function");
  });

  it("re-exports the existing UI event decorators", () => {
    expect(typeof uion).toBe("function");
    expect(typeof uionclick).toBe("function");
    expect(typeof uionrender).toBe("function");
  });

  it("keeps the source namespace identical to the subpath surface", () => {
    expect(typeof sourcePlugin.panel).toBe("function");
    expect(typeof sourcePlugin.page).toBe("function");
    expect(typeof sourcePlugin.flow).toBe("function");
    expect(typeof sourcePlugin.theme).toBe("function");
    expect(typeof sourcePlugin.locale).toBe("function");
    expect(typeof sourcePlugin.generator).toBe("function");
    expect(typeof sourcePlugin.parsePluginManifest).toBe("function");
    expect(typeof sourcePlugin.uion).toBe("function");
    expect(typeof sourcePlugin.uionclick).toBe("function");
    expect(typeof sourcePlugin.uionrender).toBe("function");
  });

  it("exposes the PluginContext type at compile time", () => {
    const shape: Pick<PluginContext, "pluginId" | "apiVersion"> = {
      pluginId: "acme.plugin",
      apiVersion: PLUGIN_API_VERSION,
    };

    expect(shape).toEqual({ pluginId: "acme.plugin", apiVersion: 2 });
  });
});

describe("definePlugin", () => {
  const setup = () => undefined;

  it("defaults apiVersion to 2 and preserves the definition", () => {
    const definition = definePlugin({ id: "acme.plugin", setup });

    expect(definition.id).toBe("acme.plugin");
    expect(definition.apiVersion).toBe(PLUGIN_API_VERSION);
    expect(definition.apiVersion).toBe(2);
    expect(definition.setup).toBe(setup);
  });

  it("preserves an explicit integer apiVersion", () => {
    const definition = definePlugin({ id: "acme.plugin", apiVersion: 3, setup });
    expect(definition.apiVersion).toBe(3);
  });

  it("returns a new object rather than mutating the input", () => {
    const input: PluginDefinition = { id: "acme.plugin", setup };
    const definition = definePlugin(input);
    expect(definition).not.toBe(input);
    expect(input.apiVersion).toBeUndefined();
  });

  it.each([
    ["null definition", null],
    ["non-object definition", "acme"],
    ["empty id", { id: "", setup }],
    ["whitespace id", { id: "   ", setup }],
    ["missing setup", { id: "acme.plugin" }],
    ["non-integer apiVersion", { id: "acme.plugin", apiVersion: 2.5, setup }],
    ["non-number apiVersion", { id: "acme.plugin", apiVersion: "2", setup }],
  ])("rejects %s", (_label, input) => {
    expect(() =>
      definePlugin(input as unknown as PluginDefinition)
    ).toThrow(PluginError);
  });
});

describe("defineBundle", () => {
  const register = () => undefined;

  it("returns the validated bundle", () => {
    const bundle = defineBundle({ name: "acme-bundle", register });
    expect(bundle.name).toBe("acme-bundle");
    expect(bundle.register).toBe(register);
  });

  it.each([
    ["null bundle", null],
    ["non-object bundle", "acme"],
    ["empty name", { name: "", register }],
    ["whitespace name", { name: "   ", register }],
    ["missing register", { name: "acme-bundle" }],
  ])("rejects %s", (_label, input) => {
    expect(() =>
      defineBundle(input as unknown as PluginBundle)
    ).toThrow(PluginError);
  });
});
