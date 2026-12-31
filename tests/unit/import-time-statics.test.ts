import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { it } from "@decaf-ts/for-testing";
import { DecoratorCategories, Metadata } from "@decaf-ts/decoration";
import { Model, ModelBuilder, model } from "@decaf-ts/decorator-validation";
import * as entry from "../../src";
import { uielement, uimodel, uiprop, renderedBy } from "../../src";

const PACKAGE_ROOT = resolve(__dirname, "../..");
const PACKAGE_VERSION = JSON.parse(
  readFileSync(resolve(PACKAGE_ROOT, "package.json"), "utf8")
).version as string;

const MODEL_STATICS = [
  "renderedBy",
  "uiPropertiesOf",
  "uiDecorationOf",
  "uiModelOf",
  "uiElementOf",
  "uiListModelOf",
  "uiHandlersFor",
  "uiLayoutOf",
  "uiIsHidden",
  "uiIsHiddenOn",
  "uiHiddenOn",
  "uiTypeOf",
  "uiListItems",
] as const;

const MODEL_BUILDER_HELPERS = [
  "uimodel",
  "renderedBy",
  "uilistmodel",
  "uihandlers",
  "uilayout",
  "uisteppedmodel",
] as const;

const REMOVED_EXPORTS = [
  "installUiDecorators",
  "uninstallUiDecorators",
  "UI_DECORATORS_EXTENSION",
  "UiDecoratorsInstallation",
  "renderedByOf",
  "uiPropertiesOf",
  "uiDecorationOf",
  "uiModelOf",
  "uiElementOf",
  "uiListModelOf",
  "uiHandlersFor",
  "uiLayoutOf",
  "uiIsHidden",
  "uiIsHiddenOn",
  "uiHiddenOn",
  "uiTypeOf",
  "uiListItems",
  "render",
] as const;

const EXPECTED_SIDE_EFFECTS = [
  "./lib/esm/index.js",
  "./lib/cjs/index.cjs",
  "./lib/esm/overrides/index.js",
  "./lib/esm/overrides/ModelBuilderExtensions.js",
  "./lib/esm/model/overrides.js",
  "./lib/esm/ui/overrides.js",
];

type ModuleKind = "esm" | "cjs";

function probeScript(moduleKind: ModuleKind, body: string): string {
  const header =
    moduleKind === "esm"
      ? [
          'import { DecoratorCategories, Metadata } from "@decaf-ts/decoration";',
          'import { BaseValidator, Model, ModelBuilder, RequiredValidator } from "@decaf-ts/decorator-validation";',
          `import * as mod from ${JSON.stringify(
            pathToFileURL(resolve(PACKAGE_ROOT, "lib/esm/index.js")).href
          )};`,
        ]
      : [
          'const { DecoratorCategories, Metadata } = require("@decaf-ts/decoration");',
          'const { BaseValidator, Model, ModelBuilder, RequiredValidator } = require("@decaf-ts/decorator-validation");',
          `const mod = require(${JSON.stringify(
            resolve(PACKAGE_ROOT, "lib/cjs/index.cjs")
          )});`,
        ];
  return [...header, body].join("\n");
}

function runFreshProcess(moduleKind: ModuleKind, body: string): any {
  const args =
    moduleKind === "esm"
      ? ["--input-type=module", "-e", probeScript(moduleKind, body)]
      : ["-e", probeScript(moduleKind, body)];
  const output = execFileSync(process.execPath, args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
}

function freshImportProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
class UiProbeModel extends Model { constructor(arg) { super(arg); } }
mod.uiprop()(UiProbeModel.prototype, "label");
mod.uielement("input")(UiProbeModel.prototype, "field");
mod.uimodel("panel", { foo: "bar" })(UiProbeModel);
mod.renderedBy("react")(UiProbeModel);
const Probe = mod.model ? mod.model()(UiProbeModel) : UiProbeModel;

const builder = ModelBuilder.builder();
builder.setName("ImportTimeUiBuilderModel");
builder.string("title");
builder.uimodel("panel", { foo: "bar" });
builder.renderedBy("vue");
builder.uilistmodel("li", { index: 1 });
builder.uihandlers({ onClick: () => {} });
builder.uilayout("section", 2, 2, { layout: true });
builder.uisteppedmodel("wizard", 3, true, { paginated: true });
const Built = builder.build();

BaseValidator.translateService = { translate: (message, ...args) => args.length ? "tr:" + message + ":" + args.join(",") : "tr:" + message };
const translated = new RequiredValidator().hasErrors("");
BaseValidator.translateService = undefined;
const plain = new RequiredValidator().hasErrors("");

console.log(JSON.stringify({
  packageName: mod.PACKAGE_NAME,
  version: mod.VERSION,
  library: Metadata.libraries()[mod.PACKAGE_NAME] ?? null,
  modelStatics: Object.fromEntries(${JSON.stringify(MODEL_STATICS)}.map((name) => [name, typeof Model[name]])),
  protoRender: typeof Model.prototype.render,
  builderCategory: ${JSON.stringify(MODEL_BUILDER_HELPERS)}.filter((name) => typeof Metadata.decorators(DecoratorCategories.MODEL_BUILDER)[name] === "function").sort(),
  builderProto: ${JSON.stringify(MODEL_BUILDER_HELPERS)}.filter((name) => typeof ModelBuilder.prototype[name] !== "undefined"),
  builderInstance: ${JSON.stringify(MODEL_BUILDER_HELPERS)}.map((name) => [name, typeof ModelBuilder.builder()[name]]),
  exports: Object.fromEntries(${JSON.stringify(REMOVED_EXPORTS)}.map((name) => [name, typeof mod[name]])),
  behavior: {
    renderedBy: Model.renderedBy(Probe),
    uiPropertiesOf: Model.uiPropertiesOf(Probe),
    decorationOf: typeof Model.uiDecorationOf(Probe, "label"),
    uiModelOf: typeof Model.uiModelOf(Probe),
    elementOf: typeof Model.uiElementOf(Probe, "field"),
    uiListModelOf: typeof Model.uiListModelOf(Probe),
    handlersFor: typeof Model.uiHandlersFor(Probe),
    layoutOf: typeof Model.uiLayoutOf(Probe),
    isHidden: Model.uiIsHidden(Probe, "label"),
    isHiddenOn: Model.uiIsHiddenOn(Probe, "label"),
    hiddenOnAlias: Model.uiHiddenOn === Model.uiIsHiddenOn,
    typeOf: typeof Model.uiTypeOf(Probe, "label"),
    listItems: Model.uiListItems(Probe),
    builtRenderedBy: Model.renderedBy(Built),
    builtUiModel: typeof Model.uiModelOf(Built),
  },
  translate: {
    translated,
    plain,
  },
}));
`
  );
}

class UiProbeModel extends Model {
  label?: string;
  field?: string;
  constructor(arg?: any) {
    super(arg);
  }
}

uiprop()(UiProbeModel.prototype, "label");
uielement("input")(UiProbeModel.prototype, "field");
uimodel("panel", { foo: "bar" })(UiProbeModel as any);
renderedBy("react")(UiProbeModel as any);
const RegisteredUiProbe = model()(UiProbeModel);

describe("ui-decorators import-time contract", () => {
  it("registers the library and restores Model statics and prototype render on import", () => {
    expect(Metadata.libraries()[entry.PACKAGE_NAME]).toBe(entry.VERSION);
    for (const name of MODEL_STATICS) {
      expect(typeof (Model as any)[name]).toBe("function");
    }
    expect(typeof (Model.prototype as any).render).toBe("function");
    expect((Model as any).uiHiddenOn).toBe((Model as any).uiIsHiddenOn);
  });

  it("registers UI builder helpers in Metadata MODEL_BUILDER and removes install/free exports", () => {
    const registered = Metadata.decorators(
      DecoratorCategories.MODEL_BUILDER
    ) as Record<string, any>;
    for (const name of MODEL_BUILDER_HELPERS) {
      expect(typeof registered[name]).toBe("function");
      expect(typeof (ModelBuilder.builder() as any)[name]).toBe("function");
      expect((ModelBuilder.prototype as any)[name]).toBeUndefined();
    }
    for (const name of REMOVED_EXPORTS) {
      expect((entry as any)[name]).toBeUndefined();
    }
  });

  it("deletes the removed extension/introspection/render source files and stale test", () => {
    for (const relative of [
      "src/extensions.ts",
      "src/model/introspection.ts",
      "src/model/render.ts",
      "tests/unit/explicit-install.test.ts",
    ]) {
      expect(existsSync(resolve(PACKAGE_ROOT, relative))).toBe(false);
    }
  });

  it("restores UI static behavior on a decorated model", () => {
    expect(Model.renderedBy(RegisteredUiProbe)).toBe("react");
    expect(Model.uiPropertiesOf(RegisteredUiProbe)).toEqual(["label", "field"]);
    expect(Model.uiDecorationOf(RegisteredUiProbe, "label")).toBeDefined();
    expect(Model.uiModelOf(RegisteredUiProbe)).toBeDefined();
    expect(Model.uiElementOf(RegisteredUiProbe, "field")).toBeDefined();
    expect(typeof Model.uiListModelOf(RegisteredUiProbe) !== "undefined").toBe(
      false
    );
    expect(typeof Model.uiHandlersFor(RegisteredUiProbe) !== "undefined").toBe(
      false
    );
    expect(typeof Model.uiLayoutOf(RegisteredUiProbe) !== "undefined").toBe(
      false
    );
    expect(Model.uiIsHidden(RegisteredUiProbe, "label")).toBe(false);
    expect(Model.uiIsHiddenOn(RegisteredUiProbe, "label")).toBe(false);
    expect(Model.uiTypeOf(RegisteredUiProbe, "label")).toBeDefined();
    expect(Model.uiListItems(RegisteredUiProbe)).toEqual(["label", "field"]);
  });

  it("keeps SAA-5409 rendering memoization tests in place", () => {
    expect(
      existsSync(
        resolve(PACKAGE_ROOT, "tests/unit/rendering-memoization.test.ts")
      )
    ).toBe(true);
  });

  it("declares truthful sideEffects entries backed by source and built outputs", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(PACKAGE_ROOT, "package.json"), "utf8")
    );
    expect(Array.isArray(pkg.sideEffects)).toBe(true);
    const sideEffects: string[] = pkg.sideEffects;
    for (const expected of EXPECTED_SIDE_EFFECTS) {
      expect(sideEffects).toContain(expected);
    }
    const builtAvailable = existsSync(resolve(PACKAGE_ROOT, "lib/esm"));
    for (const entryPath of sideEffects) {
      const builtPath = resolve(PACKAGE_ROOT, entryPath);
      const rel = entryPath.replace(/^\.\/lib\/(esm|cjs)\//, "");
      const sourceBase = rel.replace(/\.(js|cjs)$/, "");
      expect(
        [`src/${sourceBase}.ts`, `src/${sourceBase}/index.ts`].some((p) =>
          existsSync(resolve(PACKAGE_ROOT, p))
        )
      ).toBe(true);
      if (builtAvailable) {
        expect(existsSync(builtPath)).toBe(true);
      }
    }
  });

  for (const moduleKind of ["esm", "cjs"] as const) {
    it(`restores statics, builder helpers, base-validator patch and library on a fresh ${moduleKind} import`, () => {
      const result = freshImportProbe(moduleKind);

      expect(result.packageName).toBe("@decaf-ts/ui-decorators");
      expect(result.version).toBe(PACKAGE_VERSION);
      expect(result.library).toBe(result.version);
      expect(result.modelStatics).toEqual(
        Object.fromEntries(MODEL_STATICS.map((name) => [name, "function"]))
      );
      expect(result.protoRender).toBe("function");
      expect(result.builderCategory).toEqual(
        [...MODEL_BUILDER_HELPERS].sort()
      );
      expect(result.builderProto).toEqual([]);
      expect(result.builderInstance).toEqual(
        MODEL_BUILDER_HELPERS.map((name) => [name, "function"])
      );
      for (const name of REMOVED_EXPORTS) {
        expect(result.exports[name]).toBe("undefined");
      }
      expect(result.behavior).toEqual({
        renderedBy: "react",
        uiPropertiesOf: ["label", "field"],
        decorationOf: "object",
        uiModelOf: "object",
        elementOf: "object",
        uiListModelOf: "undefined",
        handlersFor: "undefined",
        layoutOf: "undefined",
        isHidden: false,
        isHiddenOn: false,
        hiddenOnAlias: true,
        typeOf: "object",
        listItems: ["label", "field"],
        builtRenderedBy: "vue",
        builtUiModel: "object",
      });
      expect(result.translate.translated).toContain("tr:");
      expect(result.translate.plain).not.toContain("tr:");
    });
  }
});
