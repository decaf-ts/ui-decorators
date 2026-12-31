/**
 * @module ui-decorators/tests/unit/plugin/manifest.test
 * @summary Unit coverage for `parsePluginManifest` / `isPluginManifest` /
 * `PLUGIN_ID_PATTERN`: valid object and JSON-string input, capability and
 * dependency defaults, and every documented rejection path (including the
 * prototype-pollution guard keys). Tests import the source tree directly.
 */

import { it } from "@decaf-ts/for-testing";
import {
  isPluginManifest,
  parsePluginManifest,
  PLUGIN_ID_PATTERN,
  PluginManifestError,
} from "../../../src/plugin";

const validEntry = (): Record<string, unknown> => ({
  apiVersion: 2,
  id: "acme.plugin",
  capabilities: ["panels", "pages"],
  dependsOn: { core: "^1.0.0", "acme.shared": "~2.1.0" },
});

const validManifest = (
  entry: Record<string, unknown> = validEntry()
): Record<string, unknown> => ({
  name: "acme-plugin",
  decaf: { plugin: entry },
});

function captureError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to throw");
}

describe("parsePluginManifest", () => {
  describe("valid input", () => {
    it("parses a v2 manifest object", () => {
      expect(parsePluginManifest(validManifest())).toEqual({
        name: "acme-plugin",
        id: "acme.plugin",
        apiVersion: 2,
        capabilities: ["panels", "pages"],
        dependsOn: { core: "^1.0.0", "acme.shared": "~2.1.0" },
      });
    });

    it("parses a JSON-string manifest", () => {
      expect(parsePluginManifest(JSON.stringify(validManifest()))).toEqual({
        name: "acme-plugin",
        id: "acme.plugin",
        apiVersion: 2,
        capabilities: ["panels", "pages"],
        dependsOn: { core: "^1.0.0", "acme.shared": "~2.1.0" },
      });
    });

    it("parses the new decaf.plugin key with generator and docs capabilities", () => {
      const entry = {
        ...validEntry(),
        capabilities: ["generator", "docs"],
      };
      expect(parsePluginManifest(validManifest(entry))).toEqual({
        name: "acme-plugin",
        id: "acme.plugin",
        apiVersion: 2,
        capabilities: ["generator", "docs"],
        dependsOn: { core: "^1.0.0", "acme.shared": "~2.1.0" },
      });
    });

    it("reads only decaf.plugin when a legacy harness key is also present", () => {
      const bothKeys = {
        name: "acme-plugin",
        decaf: {
          harness: { plugin: validEntry() },
          plugin: { ...validEntry(), id: "new.plugin" },
        },
      };

      expect(parsePluginManifest(bothKeys).id).toBe("new.plugin");
    });

    it("defaults omitted capabilities to []", () => {
      const entry = validEntry();
      delete entry.capabilities;
      expect(parsePluginManifest(validManifest(entry)).capabilities).toEqual([]);
    });

    it("defaults omitted dependsOn to {}", () => {
      const entry = validEntry();
      delete entry.dependsOn;
      expect(parsePluginManifest(validManifest(entry)).dependsOn).toEqual({});
    });

    it("accepts an id matching PLUGIN_ID_PATTERN", () => {
      const entry = { ...validEntry(), id: "a0.b_c-d" };
      expect(PLUGIN_ID_PATTERN.test("a0.b_c-d")).toBe(true);
      expect(parsePluginManifest(validManifest(entry)).id).toBe("a0.b_c-d");
    });
  });

  describe("structural rejections", () => {
    it.each([
      ["null", null],
      ["array", []],
      ["empty object", {}],
    ])("rejects %s input", (_label, input) => {
      expect(() => parsePluginManifest(input)).toThrow(PluginManifestError);
    });

    it.each([
      ["missing name", { decaf: validManifest().decaf }],
      ["non-string name", { name: 42, decaf: validManifest().decaf }],
      ["empty name", { name: "", decaf: validManifest().decaf }],
      ["whitespace name", { name: "   ", decaf: validManifest().decaf }],
      ["missing decaf", { name: "acme-plugin" }],
      ["non-object decaf", { name: "acme-plugin", decaf: "nope" }],
      ["array decaf", { name: "acme-plugin", decaf: [] }],
      ["missing decaf.plugin", { name: "acme-plugin", decaf: {} }],
      [
        "non-object decaf.plugin",
        { name: "acme-plugin", decaf: { plugin: "nope" } },
      ],
      [
        "array decaf.plugin",
        { name: "acme-plugin", decaf: { plugin: [] } },
      ],
    ])("rejects %s", (_label, input) => {
      expect(() => parsePluginManifest(input)).toThrow(PluginManifestError);
    });

    it("rejects malformed JSON", () => {
      expect(() => parsePluginManifest('{"name":')).toThrow(
        PluginManifestError
      );
    });

    it("rejects an old-key-only manifest and names decaf.plugin", () => {
      const oldKeyOnly = {
        name: "acme-plugin",
        decaf: { harness: { plugin: validEntry() } },
      };

      const error = captureError(() => parsePluginManifest(oldKeyOnly));

      expect(error).toBeInstanceOf(PluginManifestError);
      expect((error as Error).message).toContain("decaf.plugin");
    });

    it("rejects an old-key-only JSON-string manifest and names decaf.plugin", () => {
      const oldKeyOnly = {
        name: "acme-plugin",
        decaf: { harness: { plugin: validEntry() } },
      };

      const error = captureError(() =>
        parsePluginManifest(JSON.stringify(oldKeyOnly))
      );

      expect(error).toBeInstanceOf(PluginManifestError);
      expect((error as Error).message).toContain("decaf.plugin");
    });
  });

  describe("apiVersion rejections", () => {
    it.each([
      ["missing", undefined],
      ["non-integer", 2.5],
      ["string", "2"],
      ["unsupported", 1],
      ["unsupported zero", 0],
    ])("rejects %s apiVersion", (_label, apiVersion) => {
      const entry: Record<string, unknown> = { ...validEntry() };
      if (typeof apiVersion === "undefined") delete entry.apiVersion;
      else entry.apiVersion = apiVersion;
      expect(() => parsePluginManifest(validManifest(entry))).toThrow(
        PluginManifestError
      );
    });
  });

  describe("id rejections", () => {
    it.each([
      ["empty", ""],
      ["whitespace", "   "],
      ["uppercase", "Acme.Plugin"],
      ["leading hyphen", "-acme"],
      ["space", "acme plugin"],
      ["slash", "acme/plugin"],
      ["non-string", 7],
    ])("rejects %s id", (_label, id) => {
      const entry = { ...validEntry(), id };
      expect(() => parsePluginManifest(validManifest(entry))).toThrow(
        PluginManifestError
      );
    });
  });

  describe("capability rejections", () => {
    it.each([
      ["unknown capability", ["panels", "teleport"]],
      ["duplicate capability", ["panels", "panels"]],
      ["non-array capabilities", "panels"],
      ["non-string capability", ["panels", 5]],
      ["empty capability", ["panels", ""]],
    ])("rejects %s", (_label, capabilities) => {
      const entry = { ...validEntry(), capabilities };
      expect(() => parsePluginManifest(validManifest(entry))).toThrow(
        PluginManifestError
      );
    });
  });

  describe("dependsOn rejections", () => {
    it.each([
      ["array dependsOn", ["core"]],
      ["string dependsOn", "core"],
      ["invalid key", { "Not Valid": "^1.0.0" }],
      ["empty key", { "": "^1.0.0" }],
      ["empty range", { core: "" }],
      ["non-string range", { core: 1 }],
    ])("rejects %s", (_label, dependsOn) => {
      const entry = { ...validEntry(), dependsOn };
      expect(() => parsePluginManifest(validManifest(entry))).toThrow(
        PluginManifestError
      );
    });

    it.each(["__proto__", "constructor", "prototype"])(
      "rejects prototype-pollution dependency key %s",
      (key) => {
        const dependsOn = JSON.parse(`{${JSON.stringify(key)}:"^1.0.0"}`);
        const entry = { ...validEntry(), dependsOn };
        expect(() => parsePluginManifest(validManifest(entry))).toThrow(
          PluginManifestError
        );
      }
    );
  });
});

describe("isPluginManifest", () => {
  it("returns true for a valid manifest object", () => {
    expect(isPluginManifest(validManifest())).toBe(true);
  });

  it("returns true for a valid JSON-string manifest", () => {
    expect(isPluginManifest(JSON.stringify(validManifest()))).toBe(true);
  });

  it.each([
    ["null", null],
    ["empty object", {}],
    ["unsupported apiVersion", validManifest({ ...validEntry(), apiVersion: 1 })],
    ["unknown capability", validManifest({ ...validEntry(), capabilities: ["nope"] })],
    ["invalid id", validManifest({ ...validEntry(), id: "Bad Id" })],
    ["malformed JSON", "{"],
    [
      "old-key-only manifest",
      { name: "acme-plugin", decaf: { harness: { plugin: validEntry() } } },
    ],
  ])("returns false for %s", (_label, input) => {
    expect(isPluginManifest(input)).toBe(false);
  });

  it("returns true for a manifest declaring generator and docs capabilities", () => {
    const entry = { ...validEntry(), capabilities: ["generator", "docs"] };
    expect(isPluginManifest(validManifest(entry))).toBe(true);
  });
});
