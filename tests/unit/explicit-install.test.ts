import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import {
  BaseValidator,
  Model,
  ModelBuilder,
  RequiredValidator,
  model,
  type ModelArg,
} from "@decaf-ts/decorator-validation";
import {
  installUiDecorators,
  PACKAGE_NAME,
  renderedBy,
  renderedByOf,
  render,
  RenderingEngine,
  UI_DECORATORS_EXTENSION,
  uiDecorationOf,
  uielement,
  uiElementOf,
  uiHandlersFor,
  uiHiddenOn,
  uiIsHidden,
  uiIsHiddenOn,
  uiLayoutOf,
  uiListItems,
  uiListModelOf,
  uiModelOf,
  uiPropertiesOf,
  uiTypeOf,
  uimodel,
  uninstallUiDecorators,
  VERSION,
} from "../../src";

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

const MODEL_PROTOTYPE = ["render"] as const;

const BUILDER_PROTOTYPE = [
  "uimodel",
  "renderedBy",
  "uilistmodel",
  "uihandlers",
  "uilayout",
  "uisteppedmodel",
] as const;

const FREE_FUNCTIONS = {
  renderedByOf,
  uiPropertiesOf,
  uiDecorationOf,
  uiModelOf,
  uiElementOf,
  uiListModelOf,
  uiHandlersFor,
  uiLayoutOf,
  uiIsHidden,
  uiIsHiddenOn,
  uiHiddenOn,
  uiTypeOf,
  uiListItems,
  render,
} as const;

const MODEL_STATIC_IMPLEMENTATIONS: Record<
  (typeof MODEL_STATICS)[number],
  unknown
> = {
  renderedBy: renderedByOf,
  uiPropertiesOf,
  uiDecorationOf,
  uiModelOf,
  uiElementOf,
  uiListModelOf,
  uiHandlersFor,
  uiLayoutOf,
  uiIsHidden,
  uiIsHiddenOn,
  uiHiddenOn,
  uiTypeOf,
  uiListItems,
};

const ORIGINAL_GET_MESSAGE = BaseValidator.prototype.getMessage;

const PACKAGE_ROOT = resolve(__dirname, "../..");

type ModuleKind = "esm" | "cjs";

function moduleScript(moduleKind: ModuleKind): string {
  if (moduleKind === "esm") {
    const entry = pathToFileURL(
      resolve(PACKAGE_ROOT, "lib/esm/index.js")
    ).href;
    return [
      'import { Metadata } from "@decaf-ts/decoration";',
      'import { BaseValidator, Model, ModelBuilder, model } from "@decaf-ts/decorator-validation";',
      "const originalGetMessage = BaseValidator.prototype.getMessage;",
      `const mod = await import(${JSON.stringify(entry)});`,
    ].join("\n");
  }
  const entry = resolve(PACKAGE_ROOT, "lib/cjs/index.cjs");
  return [
    'const { Metadata } = require("@decaf-ts/decoration");',
    'const { BaseValidator, Model, ModelBuilder, model } = require("@decaf-ts/decorator-validation");',
    "const originalGetMessage = BaseValidator.prototype.getMessage;",
    `const mod = require(${JSON.stringify(entry)});`,
  ].join("\n");
}

function runFreshProcess(moduleKind: ModuleKind, body: string): any {
  const script = [moduleScript(moduleKind), body].join("\n");
  const args =
    moduleKind === "esm"
      ? ["--input-type=module", "-e", script]
      : ["-e", script];
  const output = execFileSync(process.execPath, args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
}

const SNAPSHOT_SOURCE = `
const snapshot = () => ({
  statics: Object.fromEntries(${JSON.stringify(MODEL_STATICS)}.map((name) => [name, typeof Model[name]])),
  prototype: Object.fromEntries(${JSON.stringify(MODEL_PROTOTYPE)}.map((name) => [name, typeof Model.prototype[name]])),
  builder: Object.fromEntries(${JSON.stringify(BUILDER_PROTOTYPE)}.map((name) => [name, typeof ModelBuilder.prototype[name]])),
  getMessageOriginal: BaseValidator.prototype.getMessage === originalGetMessage,
});
`;

function freshImportProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${SNAPSHOT_SOURCE}
const valueExports = [
  "installUiDecorators",
  "uninstallUiDecorators",
  "UI_DECORATORS_EXTENSION",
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
  "uimodel",
  "uielement",
];
const exports = Object.fromEntries(valueExports.map((name) => [name, typeof mod[name]]));
console.log(JSON.stringify({
  snapshot: snapshot(),
  extension: mod.UI_DECORATORS_EXTENSION,
  exports,
  registered: Metadata.libraries()[mod.PACKAGE_NAME] ?? null,
  version: mod.VERSION,
}));
`
  );
}

function freshLifecycleProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${SNAPSHOT_SOURCE}
const versionOf = () => Metadata.libraries()[mod.PACKAGE_NAME] ?? null;
const before = snapshot();
const versionBefore = versionOf();
const first = mod.installUiDecorators();
const second = mod.installUiDecorators();
const versionDuring = versionOf();
const during = snapshot();
const sameHandle = first === second;
const handleName = first.name;
const staticIdentities = Object.fromEntries(
  ${JSON.stringify(MODEL_STATICS)}.map((name) => {
    const expected = name === "renderedBy" ? mod.renderedByOf : mod[name];
    return [name, Model[name] === expected];
  })
);
first.dispose();
first.dispose();
const versionAfterDispose = versionOf();
const afterDispose = snapshot();
const reinstalled = mod.installUiDecorators();
const afterReinstall = snapshot();
const versionAfterReinstall = versionOf();
const reinstallFresh = reinstalled !== first;
const reinstallName = reinstalled.name;
mod.uninstallUiDecorators();
mod.uninstallUiDecorators();
const afterUninstall = snapshot();
const versionAfterUninstall = versionOf();
console.log(JSON.stringify({
  before,
  versionBefore,
  sameHandle,
  handleName,
  staticIdentities,
  during,
  versionDuring,
  afterDispose,
  versionAfterDispose,
  reinstallFresh,
  reinstallName,
  afterReinstall,
  versionAfterReinstall,
  afterUninstall,
  versionAfterUninstall,
  version: mod.VERSION,
}));
`
  );
}

function freshDecoratorTriggerProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${SNAPSHOT_SOURCE}
const before = snapshot();
class UimodelTriggered {}
mod.uimodel("div")(UimodelTriggered);
const afterUimodel = snapshot();
const installIdempotent = mod.installUiDecorators() === mod.installUiDecorators();
mod.uninstallUiDecorators();
const afterUninstall = snapshot();
class ElementTriggered {
  value;
}
mod.uielement("input")(ElementTriggered.prototype, "value");
const afterUielement = snapshot();
console.log(JSON.stringify({
  before,
  afterUimodel,
  installIdempotent,
  afterUninstall,
  afterUielement,
}));
`
  );
}

function freshFreeFunctionsProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${SNAPSHOT_SOURCE}
class FreeFixture extends Model {
  constructor(arg) {
    super(arg);
  }
}
model()(FreeFixture);
mod.uimodel("free-surface")(FreeFixture);
mod.renderedBy("explicit-install-probe")(FreeFixture);
mod.uielement("input")(FreeFixture.prototype, "name");
mod.uninstallUiDecorators();
const before = snapshot();
const originalLog = console.log;
let rendered;
try {
  console.log = () => {};
  class ProbeEngine extends mod.RenderingEngine {
    constructor() {
      super("explicit-install-probe");
    }
    getModal() {
      return Promise.resolve({});
    }
    getToast() {
      return Promise.resolve({});
    }
    getSpinner() {
      return Promise.resolve({});
    }
    router() {
      return {};
    }
    async initialize() {
      this.initialized = true;
    }
    render(target, ...args) {
      return { name: target.constructor.name, args };
    }
  }
  new ProbeEngine();
  console.log = originalLog;
  rendered = mod.render(new FreeFixture({ name: "x" }), { operation: "read" });
} finally {
  console.log = originalLog;
}
const free = {
  modelTag: mod.uiModelOf(FreeFixture)?.tag ?? null,
  properties: mod.uiPropertiesOf(FreeFixture) ?? null,
  listItems: mod.uiListItems(FreeFixture) ?? null,
  elementTag: mod.uiElementOf(FreeFixture, "name")?.tag ?? null,
  renderedBy: mod.renderedByOf(FreeFixture) ?? null,
  hidden: mod.uiIsHidden(FreeFixture, "name"),
  rendered,
};
const after = snapshot();
console.log(JSON.stringify({ before, free, after }));
`
  );
}

function undefinedStatics() {
  return Object.fromEntries(MODEL_STATICS.map((name) => [name, "undefined"]));
}

function functionStatics() {
  return Object.fromEntries(MODEL_STATICS.map((name) => [name, "function"]));
}

function cleanSnapshot() {
  return {
    statics: undefinedStatics(),
    prototype: { render: "undefined" },
    builder: {
      uimodel: "undefined",
      renderedBy: "undefined",
      uilistmodel: "undefined",
      uihandlers: "undefined",
      uilayout: "undefined",
      uisteppedmodel: "undefined",
    },
    getMessageOriginal: true,
  };
}

function installedSnapshot() {
  return {
    statics: functionStatics(),
    prototype: { render: "function" },
    builder: {
      uimodel: "function",
      renderedBy: "function",
      uilistmodel: "function",
      uihandlers: "function",
      uilayout: "function",
      uisteppedmodel: "function",
    },
    getMessageOriginal: false,
  };
}

function expectStaticsInstalled() {
  for (const name of MODEL_STATICS) {
    expect(Object.prototype.hasOwnProperty.call(Model, name)).toBe(true);
    expect(typeof (Model as any)[name]).toBe("function");
  }
  expect(typeof (Model.prototype as any).render).toBe("function");
  for (const name of BUILDER_PROTOTYPE) {
    expect(typeof (ModelBuilder.prototype as any)[name]).toBe("function");
  }
  expect((BaseValidator.prototype as any).getMessage).not.toBe(
    ORIGINAL_GET_MESSAGE
  );
}

function expectStaticsRemoved() {
  for (const name of MODEL_STATICS) {
    expect(Object.prototype.hasOwnProperty.call(Model, name)).toBe(false);
    expect((Model as any)[name]).toBeUndefined();
  }
  expect(Object.prototype.hasOwnProperty.call(Model.prototype, "render")).toBe(
    false
  );
  expect((Model.prototype as any).render).toBeUndefined();
  for (const name of BUILDER_PROTOTYPE) {
    expect((ModelBuilder.prototype as any)[name]).toBeUndefined();
  }
  expect((BaseValidator.prototype as any).getMessage).toBe(
    ORIGINAL_GET_MESSAGE
  );
}

function createFreeFixture() {
  class FreeFixture extends Model {
    name?: string;

    constructor(arg?: ModelArg<FreeFixture>) {
      super(arg);
    }
  }
  model()(FreeFixture as any);
  uimodel("free-surface")(FreeFixture as any);
  renderedBy("explicit-install-probe")(FreeFixture as any);
  uielement("input")(FreeFixture.prototype, "name" as any);
  return FreeFixture;
}

let probeEngineRegistered = false;

function ensureProbeEngine() {
  if (probeEngineRegistered) return;
  const output = console.log;
  try {
    console.log = () => {};
    class ProbeEngine extends RenderingEngine<any> {
      constructor() {
        super("explicit-install-probe");
      }
      getModal(): any {
        return Promise.resolve({});
      }
      getToast(): any {
        return Promise.resolve({});
      }
      getSpinner(): any {
        return Promise.resolve({});
      }
      router(): any {
        return {};
      }
      async initialize(): Promise<void> {
        this.initialized = true;
      }
      render(target: Model, ...args: any[]): any {
        return { name: target.constructor.name, args };
      }
    }
    new ProbeEngine();
  } finally {
    console.log = output;
  }
  probeEngineRegistered = true;
}

describe("ui-decorators explicit-install contract", () => {
  beforeEach(() => {
    uninstallUiDecorators();
  });

  afterAll(() => {
    uninstallUiDecorators();
  });

  it("importing the source entry leaves all UI augmentations and version unregistered", () => {
    expect(UI_DECORATORS_EXTENSION).toBe("@decaf-ts/ui-decorators");
    expectStaticsRemoved();
    expect(typeof installUiDecorators).toBe("function");
    expect(typeof uninstallUiDecorators).toBe("function");
    for (const [name, fn] of Object.entries(FREE_FUNCTIONS)) {
      expect(typeof fn).toBe("function");
      expect(name).toBeTruthy();
    }
    expect(Metadata.libraries()[PACKAGE_NAME]).toBeUndefined();
  });

  it("installUiDecorators registers the library version idempotently and keeps it after uninstall", () => {
    const first = installUiDecorators();
    const second = installUiDecorators();
    expect(second).toBe(first);
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    uninstallUiDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    installUiDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
    uninstallUiDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
  });

  for (const moduleKind of ["esm", "cjs"] as const) {
    it(`built ${moduleKind} entry import-only is clean and exposes the explicit surface`, () => {
      const result = freshImportProbe(moduleKind);
      expect(result.snapshot).toEqual(cleanSnapshot());
      expect(result.registered).toBeNull();
      expect(result.version).toBeTruthy();
      expect(result.extension).toBe("@decaf-ts/ui-decorators");
      expect(result.exports).toEqual({
        installUiDecorators: "function",
        uninstallUiDecorators: "function",
        UI_DECORATORS_EXTENSION: "string",
        renderedByOf: "function",
        uiPropertiesOf: "function",
        uiDecorationOf: "function",
        uiModelOf: "function",
        uiElementOf: "function",
        uiListModelOf: "function",
        uiHandlersFor: "function",
        uiLayoutOf: "function",
        uiIsHidden: "function",
        uiIsHiddenOn: "function",
        uiHiddenOn: "function",
        uiTypeOf: "function",
        uiListItems: "function",
        render: "function",
        uimodel: "function",
        uielement: "function",
      });
    });

    it(`built ${moduleKind} entry install/uninstall/dispose lifecycle is idempotent`, () => {
      const result = freshLifecycleProbe(moduleKind);
      expect(result.before).toEqual(cleanSnapshot());
      expect(result.versionBefore).toBeNull();
      expect(result.sameHandle).toBe(true);
      expect(result.handleName).toBe("@decaf-ts/ui-decorators");
      expect(result.staticIdentities).toEqual(
        Object.fromEntries(MODEL_STATICS.map((name) => [name, true]))
      );
      expect(result.during).toEqual(installedSnapshot());
      expect(result.versionDuring).toBe(result.version);
      expect(result.afterDispose).toEqual(cleanSnapshot());
      expect(result.versionAfterDispose).toBe(result.version);
      expect(result.reinstallFresh).toBe(true);
      expect(result.reinstallName).toBe("@decaf-ts/ui-decorators");
      expect(result.afterReinstall).toEqual(installedSnapshot());
      expect(result.versionAfterReinstall).toBe(result.version);
      expect(result.afterUninstall).toEqual(cleanSnapshot());
      expect(result.versionAfterUninstall).toBe(result.version);
    });

    it(`built ${moduleKind} entry installs from @uimodel and @uielement decorator triggers`, () => {
      const result = freshDecoratorTriggerProbe(moduleKind);
      expect(result.before).toEqual(cleanSnapshot());
      expect(result.afterUimodel).toEqual(installedSnapshot());
      expect(result.installIdempotent).toBe(true);
      expect(result.afterUninstall).toEqual(cleanSnapshot());
      expect(result.afterUielement).toEqual(installedSnapshot());
    });

    it(`built ${moduleKind} entry free introspection and render work without installation`, () => {
      const result = freshFreeFunctionsProbe(moduleKind);
      expect(result.before).toEqual(cleanSnapshot());
      expect(result.free).toEqual({
        modelTag: "free-surface",
        properties: ["name"],
        listItems: ["name"],
        elementTag: "input",
        renderedBy: "explicit-install-probe",
        hidden: false,
        rendered: {
          name: "FreeFixture",
          args: [{ operation: "read" }],
        },
      });
      expect(result.after).toEqual(cleanSnapshot());
    });
  }

  it("installUiDecorators installs every augmentation and returns the same handle", () => {
    const first = installUiDecorators();
    const second = installUiDecorators();

    expect(second).toBe(first);
    expect(first.name).toBe(UI_DECORATORS_EXTENSION);
    expect(typeof first.dispose).toBe("function");
    expectStaticsInstalled();
    for (const name of MODEL_STATICS) {
      expect((Model as any)[name]).toBe(MODEL_STATIC_IMPLEMENTATIONS[name]);
    }
  });

  it("uninstallUiDecorators and dispose remove every augmentation and restore BaseValidator.getMessage", () => {
    const first = installUiDecorators();
    expectStaticsInstalled();

    (first as any).dispose();
    expectStaticsRemoved();

    (first as any).dispose();
    expectStaticsRemoved();

    const reinstalled = installUiDecorators();
    expect(reinstalled).not.toBe(first);
    expectStaticsInstalled();

    uninstallUiDecorators();
    expectStaticsRemoved();

    expect(() => uninstallUiDecorators()).not.toThrow();
    expectStaticsRemoved();
  });

  it("a stale handle dispose does not remove a later installation", () => {
    const first = installUiDecorators();
    first.dispose();
    expectStaticsRemoved();

    const second = installUiDecorators();
    expect(second).not.toBe(first);
    expectStaticsInstalled();

    first.dispose();
    expectStaticsInstalled();

    second.dispose();
    expectStaticsRemoved();
  });

  it("BaseValidator.getMessage delegates to translateService while installed and restores on uninstall", () => {
    const state = BaseValidator as any;
    state.translateService = { translate: (message: string) => `tr:${message}` };
    try {
      installUiDecorators();
      const validator = new RequiredValidator();
      expect((validator as any).getMessage("required")).toBe("tr:required");
    } finally {
      state.translateService = undefined;
      uninstallUiDecorators();
    }
    expect((BaseValidator.prototype as any).getMessage).toBe(
      ORIGINAL_GET_MESSAGE
    );
    const validator = new RequiredValidator();
    expect((validator as any).getMessage("required")).toBe("required");
  });

  it("@uimodel and @uielement decorator factories trigger idempotent installation", () => {
    expectStaticsRemoved();

    class UimodelTriggered {}
    uimodel("div")(UimodelTriggered as any);
    expectStaticsInstalled();
    expect(installUiDecorators()).toBe(installUiDecorators());

    uninstallUiDecorators();
    expectStaticsRemoved();

    class ElementTriggered {
      value?: string;
    }
    uielement("input")(ElementTriggered.prototype, "value" as any);
    expectStaticsInstalled();
    expect(installUiDecorators()).toBe(installUiDecorators());
  });

  it("free introspection and render work while UI augmentations are uninstalled", () => {
    const FreeFixture = createFreeFixture();
    uninstallUiDecorators();
    expectStaticsRemoved();

    ensureProbeEngine();

    expect(uiModelOf(FreeFixture)?.tag).toBe("free-surface");
    expect(uiPropertiesOf(FreeFixture)).toEqual(["name"]);
    expect(uiListItems(FreeFixture)).toEqual(["name"]);
    expect(uiElementOf(FreeFixture, "name")?.tag).toBe("input");
    expect(uiDecorationOf(FreeFixture, "name")).toBeDefined();
    expect(uiTypeOf(FreeFixture, "name")?.tag).toBe("input");
    expect(renderedByOf(FreeFixture)).toBe("explicit-install-probe");
    expect(uiIsHidden(FreeFixture, "name")).toBe(false);
    expect(uiHiddenOn(FreeFixture, "name")).toBe(false);
    expect(uiIsHiddenOn(FreeFixture, "name")).toBe(false);

    const instance = new FreeFixture({ name: "x" } as any);
    expect(render(instance, { operation: "read" })).toEqual({
      name: "FreeFixture",
      args: [{ operation: "read" }],
    });

    expectStaticsRemoved();
  });
});
