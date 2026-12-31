/**
 * @module ui-decorators/tests/unit/decoration-extensions
 * @summary Covers the Decoration-API extension surface of the UI decorators.
 *
 * Every converted decorator (`@visibleIf`, `@hideOn`, `@hideFor`, `@showFor`,
 * `@renderIf`, `@uielement`, `@uiprop`, `@uichild`) is backed by a Decoration
 * key from `UIDecoratorKeys`. These specs prove that:
 * - an extension registered on each key runs after the base decorator, sees
 *   the base metadata/gates, and receives cloned call arguments;
 * - the extension can append a feature-style visibility gate consumed by
 *   `getVisibilityGates` and the `RenderingEngine`;
 * - without extensions the emitted metadata/gate shape is unchanged.
 */
import { it } from "@decaf-ts/for-testing";
import {
  appendVisibilityGate,
  FieldDefinition,
  getUIAttributeKey,
  getVisibilityGates,
  hideFor,
  hideOn,
  hidden,
  renderIf,
  RenderingEngine,
  showFor,
  UIDecoratorKeys,
  UIKeys,
  uichild,
  uielement,
  uimodel,
  uiprop,
  visibleIf,
} from "../../src";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";
import { Decoration, Metadata } from "@decaf-ts/decoration";

class ExtensionTestEngine extends RenderingEngine<void> {
  constructor() {
    super("decoration-extensions-test");
  }

  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown>
  ): FieldDefinition<void> {
    return this.toFieldDefinition(model, globalProps);
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }
}

const engine = new ExtensionTestEngine();

function childNames(def: FieldDefinition<void>): string[] | undefined {
  return def.children?.map((child) => child.props.name as string);
}

type DecorationRegistryEntry = {
  decorators?: Set<unknown>;
  extras?: Set<unknown>;
};
type DecorationRegistry = Record<string, Record<string, DecorationRegistryEntry>>;

const decorationRegistry = (
  Decoration as unknown as { decorators: DecorationRegistry }
).decorators;

function snapshotDecorationRegistry(): DecorationRegistry {
  return Object.fromEntries(
    Object.entries(decorationRegistry).map(([key, flavours]) => [
      key,
      Object.fromEntries(
        Object.entries(flavours).map(([flavour, entry]) => [
          flavour,
          { decorators: entry.decorators, extras: entry.extras },
        ])
      ),
    ])
  );
}

function restoreDecorationRegistry(snapshot: DecorationRegistry): void {
  for (const key of Object.keys(decorationRegistry)) {
    delete decorationRegistry[key];
  }
  for (const [key, flavours] of Object.entries(snapshot)) {
    decorationRegistry[key] = {};
    for (const [flavour, entry] of Object.entries(flavours)) {
      decorationRegistry[key][flavour] = {
        ...(entry.decorators ? { decorators: entry.decorators } : {}),
        ...(entry.extras ? { extras: entry.extras } : {}),
      };
    }
  }
}

function withoutExtensions(): void {
  for (const key of Object.values(UIDecoratorKeys)) {
    for (const entry of Object.values(decorationRegistry[key] ?? {})) {
      delete entry.extras;
    }
  }
}

function metadataFor(
  owner: any,
  propertyKey: string | symbol | undefined,
  key: string
): unknown {
  const target = typeof owner === "function" ? owner : owner.constructor;
  return Metadata.get(
    target,
    getUIAttributeKey(String(propertyKey), key)
  );
}

describe("Decoration-API extensions per ui-decorator key", () => {
  let registrySnapshot: DecorationRegistry;

  beforeEach(() => {
    registrySnapshot = snapshotDecorationRegistry();
  });

  afterEach(() => {
    restoreDecorationRegistry(registrySnapshot);
  });

  describe("visibleIf (property target)", () => {
    it("runs after base gates, receives cloned args, preserves them, and appends a feature gate", () => {
      const observed: { args: unknown[]; gates: string[]; kinds: string[] }[] =
        [];
      const basePredicate = ({ operation }: any) =>
        operation === OperationKeys.READ;

      Decoration.for(UIDecoratorKeys.VISIBLE_IF)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                gates: gates.map((gate) => gate.id),
                kinds: gates.map((gate) => gate.kind),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:reports",
                "show",
                (context) => context.evaluateFlag?.("reports") === true,
                propertyKey
              );
            },
        })
        .apply();

      const options = { id: "base-visible", kind: "show" as const };

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedVisibleIfModel extends Model {
        @uielement("input")
        @visibleIf(basePredicate, options)
        reports!: string;

        constructor(arg?: ModelArg<ExtendedVisibleIfModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args[0]).toBe(basePredicate);
      expect(observed[0].args[1]).toEqual(options);
      expect(observed[0].args[1]).not.toBe(options);
      expect(observed[0].gates).toEqual(["base-visible"]);
      expect(observed[0].kinds).toEqual(["show"]);

      const gates = getVisibilityGates(ExtendedVisibleIfModel, "reports");
      expect(gates.map((gate) => gate.id)).toEqual([
        "base-visible",
        "featureFlag:show:reports",
      ]);
      expect(gates.map((gate) => gate.kind)).toEqual(["show", "show"]);
      expect(
        metadataFor(ExtendedVisibleIfModel, "reports", UIKeys.HIDDEN)
      ).toBeUndefined();
      expect(
        metadataFor(ExtendedVisibleIfModel, "reports", UIKeys.SHOW_FOR)
      ).toBeUndefined();

      const instance = new ExtendedVisibleIfModel({ reports: "x" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(childNames(shown)).toEqual(["reports"]);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();

      const baseDenied = engine.render(instance, {
        operation: OperationKeys.UPDATE,
        evaluateFlag: () => true,
      });
      expect(childNames(baseDenied)).toBeUndefined();
    });
  });

  describe("visibleIf (class target)", () => {
    it("runs after the class-level base gate and appends a class feature gate", () => {
      const observed: { args: unknown[]; gates: string[]; kinds: string[] }[] =
        [];
      const basePredicate = ({ operation }: any) =>
        operation === OperationKeys.READ;

      Decoration.for(UIDecoratorKeys.VISIBLE_IF)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              expect(propertyKey).toBeUndefined();
              const gates = getVisibilityGates(target);
              observed.push({
                args,
                gates: gates.map((gate) => gate.id),
                kinds: gates.map((gate) => gate.kind),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:class-reports",
                "show",
                (context) => context.evaluateFlag?.("class-reports") === true
              );
            },
        })
        .apply();

      const options = { id: "class-base" };

      @uimodel("decaf-crud-form")
      @model()
      @visibleIf(basePredicate, options)
      class ExtendedClassGateModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<ExtendedClassGateModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args[0]).toBe(basePredicate);
      expect(observed[0].args[1]).toEqual(options);
      expect(observed[0].args[1]).not.toBe(options);
      expect(observed[0].gates).toEqual(["class-base"]);
      expect(observed[0].kinds).toEqual(["show"]);

      const gates = getVisibilityGates(ExtendedClassGateModel);
      expect(gates.map((gate) => gate.id)).toEqual([
        "class-base",
        "featureFlag:show:class-reports",
      ]);

      const instance = new ExtendedClassGateModel({ name: "x" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(shown.renderSatisfied).toBe(true);
      expect(childNames(shown)).toEqual(["name"]);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(flagOff.renderSatisfied).toBe(false);
      expect(flagOff.children).toBeUndefined();

      const baseDenied = engine.render(instance, {
        operation: OperationKeys.UPDATE,
        evaluateFlag: () => true,
      });
      expect(baseDenied.renderSatisfied).toBe(false);
      expect(baseDenied.children).toBeUndefined();
    });
  });

  describe("hideOn", () => {
    it("runs after hidden metadata and base gate, preserves them, and appends a feature gate", () => {
      const observed: {
        args: unknown[];
        hidden: unknown;
        gates: string[];
        kinds: string[];
      }[] = [];

      Decoration.for(UIDecoratorKeys.HIDE_ON)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                hidden: metadataFor(target, propertyKey, UIKeys.HIDDEN),
                gates: gates.map((gate) => gate.id),
                kinds: gates.map((gate) => gate.kind),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:audit",
                "show",
                (context) => context.evaluateFlag?.("audit") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedHideOnModel extends Model {
        @uielement("input")
        @hideOn(OperationKeys.CREATE)
        audit!: string;

        constructor(arg?: ModelArg<ExtendedHideOnModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args).toEqual([OperationKeys.CREATE]);
      expect(observed[0].hidden).toEqual([OperationKeys.CREATE]);
      expect(observed[0].gates).toEqual(["hideOn:create"]);
      expect(observed[0].kinds).toEqual(["hide"]);

      const gates = getVisibilityGates(ExtendedHideOnModel, "audit");
      expect(gates.map((gate) => gate.id)).toEqual([
        "hideOn:create",
        "featureFlag:show:audit",
      ]);
      expect(gates.map((gate) => gate.kind)).toEqual(["hide", "show"]);
      expect(
        metadataFor(ExtendedHideOnModel, "audit", UIKeys.HIDDEN)
      ).toEqual([OperationKeys.CREATE]);

      const instance = new ExtendedHideOnModel({ audit: "x" });
      const editable = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(childNames(editable)).toEqual(["audit"]);
      expect(
        editable.children?.find((child) => child.props.name === "audit")?.props
          .visibility?.hidden
      ).toBe(false);

      const createHidden = engine.render(instance, {
        operation: OperationKeys.CREATE,
        evaluateFlag: () => true,
      });
      expect(childNames(createHidden)).toEqual(["audit"]);
      expect(
        createHidden.children?.find((child) => child.props.name === "audit")
          ?.props.visibility?.hidden
      ).toBe(true);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();
    });

    it("covers @hidden() through the hideOn key", () => {
      const observed: { args: unknown[]; hidden: unknown; gates: string[] }[] =
        [];

      Decoration.for(UIDecoratorKeys.HIDE_ON)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                hidden: metadataFor(target, propertyKey, UIKeys.HIDDEN),
                gates: gates.map((gate) => gate.id),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:always",
                "show",
                (context) => context.evaluateFlag?.("always") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class HiddenAliasExtensionModel extends Model {
        @uielement("input")
        @hidden()
        alwaysHidden!: string;

        constructor(arg?: ModelArg<HiddenAliasExtensionModel>) {
          super(arg);
        }
      }

      const allOperations = [
        OperationKeys.CREATE,
        OperationKeys.READ,
        OperationKeys.UPDATE,
        OperationKeys.DELETE,
      ];

      expect(observed).toHaveLength(1);
      expect(observed[0].args).toEqual(allOperations);
      expect(observed[0].hidden).toEqual(allOperations);
      expect(observed[0].gates).toEqual([
        "hideOn:create,read,update,delete",
      ]);

      const gates = getVisibilityGates(
        HiddenAliasExtensionModel,
        "alwaysHidden"
      );
      expect(gates.map((gate) => gate.id)).toEqual([
        "hideOn:create,read,update,delete",
        "featureFlag:show:always",
      ]);

      const def = engine.render(
        new HiddenAliasExtensionModel({ alwaysHidden: "x" }),
        { operation: OperationKeys.READ, evaluateFlag: () => true }
      );
      expect(
        def.children?.find((child) => child.props.name === "alwaysHidden")
          ?.props.visibility?.hidden
      ).toBe(true);
    });
  });

  describe("hideFor", () => {
    it("runs after namespace metadata and base gate, preserves them, and appends a feature gate", () => {
      const observed: {
        args: unknown[];
        hideFor: unknown;
        gates: string[];
        kinds: string[];
      }[] = [];

      Decoration.for(UIDecoratorKeys.HIDE_FOR)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                hideFor: metadataFor(target, propertyKey, UIKeys.HIDE_FOR),
                gates: gates.map((gate) => gate.id),
                kinds: gates.map((gate) => gate.kind),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:billing",
                "show",
                (context) => context.evaluateFlag?.("billing") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedHideForModel extends Model {
        @uielement("input")
        @hideFor("tenant:beta")
        tenantField!: string;

        constructor(arg?: ModelArg<ExtendedHideForModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args).toEqual(["tenant:beta"]);
      expect(observed[0].hideFor).toEqual(["tenant:beta"]);
      expect(observed[0].gates).toEqual(["hideFor:tenant:beta"]);
      expect(observed[0].kinds).toEqual(["hide"]);

      const gates = getVisibilityGates(ExtendedHideForModel, "tenantField");
      expect(gates.map((gate) => gate.id)).toEqual([
        "hideFor:tenant:beta",
        "featureFlag:show:billing",
      ]);
      expect(gates.map((gate) => gate.kind)).toEqual(["hide", "show"]);
      expect(
        metadataFor(ExtendedHideForModel, "tenantField", UIKeys.HIDE_FOR)
      ).toEqual(["tenant:beta"]);

      const instance = new ExtendedHideForModel({ tenantField: "x" });
      const visible = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => true,
      });
      expect(childNames(visible)).toEqual(["tenantField"]);
      expect(
        visible.children?.find((child) => child.props.name === "tenantField")
          ?.props.visibility?.hidden
      ).toBe(false);

      const baseHidden = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:beta",
        evaluateFlag: () => true,
      });
      expect(childNames(baseHidden)).toEqual(["tenantField"]);
      expect(
        baseHidden.children?.find((child) => child.props.name === "tenantField")
          ?.props.visibility?.hidden
      ).toBe(true);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();
    });
  });

  describe("showFor", () => {
    it("runs after namespace metadata and base gate, preserves them, and appends a feature gate", () => {
      const observed: {
        args: unknown[];
        showFor: unknown;
        gates: string[];
        kinds: string[];
      }[] = [];

      Decoration.for(UIDecoratorKeys.SHOW_FOR)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                showFor: metadataFor(target, propertyKey, UIKeys.SHOW_FOR),
                gates: gates.map((gate) => gate.id),
                kinds: gates.map((gate) => gate.kind),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:alpha",
                "show",
                (context) => context.evaluateFlag?.("alpha") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedShowForModel extends Model {
        @uielement("input")
        @showFor("tenant:alpha")
        alphaField!: string;

        constructor(arg?: ModelArg<ExtendedShowForModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args).toEqual(["tenant:alpha"]);
      expect(observed[0].showFor).toEqual(["tenant:alpha"]);
      expect(observed[0].gates).toEqual(["showFor:tenant:alpha"]);
      expect(observed[0].kinds).toEqual(["show"]);

      const gates = getVisibilityGates(ExtendedShowForModel, "alphaField");
      expect(gates.map((gate) => gate.id)).toEqual([
        "showFor:tenant:alpha",
        "featureFlag:show:alpha",
      ]);
      expect(gates.map((gate) => gate.kind)).toEqual(["show", "show"]);
      expect(
        metadataFor(ExtendedShowForModel, "alphaField", UIKeys.SHOW_FOR)
      ).toEqual(["tenant:alpha"]);

      const instance = new ExtendedShowForModel({ alphaField: "x" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => true,
      });
      expect(childNames(shown)).toEqual(["alphaField"]);

      const baseDenied = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:beta",
        evaluateFlag: () => true,
      });
      expect(childNames(baseDenied)).toBeUndefined();

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();
    });
  });

  describe("renderIf", () => {
    it("runs on the renderIf key after base metadata, preserves it, and appends a feature gate", () => {
      const renderIfObserved: {
        args: unknown[];
        showFor: unknown;
        renderIf: unknown;
        gates: string[];
      }[] = [];
      const showForCalls: unknown[][] = [];

      Decoration.for(UIDecoratorKeys.SHOW_FOR)
        .extend({
          decorator: (...args: any[]) => () => {
            showForCalls.push(args);
          },
        })
        .apply();

      Decoration.for(UIDecoratorKeys.RENDER_IF)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              renderIfObserved.push({
                args,
                showFor: metadataFor(target, propertyKey, UIKeys.SHOW_FOR),
                renderIf: metadataFor(target, propertyKey, UIKeys.RENDER_IF),
                gates: gates.map((gate) => gate.id),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:render-alpha",
                "show",
                (context) =>
                  context.evaluateFlag?.("render-alpha") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedRenderIfModel extends Model {
        @uielement("input")
        @renderIf("tenant:alpha")
        alphaOnly!: string;

        constructor(arg?: ModelArg<ExtendedRenderIfModel>) {
          super(arg);
        }
      }

      expect(showForCalls).toEqual([]);
      expect(renderIfObserved).toHaveLength(1);
      expect(renderIfObserved[0].args).toEqual(["tenant:alpha"]);
      expect(renderIfObserved[0].showFor).toEqual(["tenant:alpha"]);
      expect(renderIfObserved[0].renderIf).toBeUndefined();
      expect(renderIfObserved[0].gates).toEqual(["showFor:tenant:alpha"]);

      const gates = getVisibilityGates(ExtendedRenderIfModel, "alphaOnly");
      expect(gates.map((gate) => gate.id)).toEqual([
        "showFor:tenant:alpha",
        "featureFlag:show:render-alpha",
      ]);
      expect(gates.map((gate) => gate.kind)).toEqual(["show", "show"]);
      expect(
        metadataFor(ExtendedRenderIfModel, "alphaOnly", UIKeys.SHOW_FOR)
      ).toEqual(["tenant:alpha"]);
      expect(
        metadataFor(ExtendedRenderIfModel, "alphaOnly", UIKeys.RENDER_IF)
      ).toBeUndefined();

      const instance = new ExtendedRenderIfModel({ alphaOnly: "x" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => true,
      });
      expect(childNames(shown)).toEqual(["alphaOnly"]);

      const baseDenied = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:beta",
        evaluateFlag: () => true,
      });
      expect(childNames(baseDenied)).toBeUndefined();

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();
    });
  });

  describe("uielement", () => {
    it("runs after element metadata, receives cloned args, preserves it, and appends a feature gate", () => {
      const observed: {
        args: unknown[];
        element: unknown;
        gates: string[];
      }[] = [];

      Decoration.for(UIDecoratorKeys.UI_ELEMENT)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                element: metadataFor(target, propertyKey, UIKeys.ELEMENT),
                gates: gates.map((gate) => gate.id),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:element",
                "show",
                (context) => context.evaluateFlag?.("element") === true,
                propertyKey
              );
            },
        })
        .apply();

      const elementProps = { label: "Element", type: "text" };

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedElementModel extends Model {
        @uielement("input", elementProps, true)
        label!: string;

        constructor(arg?: ModelArg<ExtendedElementModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args[0]).toBe("input");
      expect(observed[0].args[1]).toEqual(elementProps);
      expect(observed[0].args[1]).not.toBe(elementProps);
      expect(observed[0].args[2]).toBe(true);
      expect(observed[0].element).toEqual({
        tag: "input",
        serialize: true,
        props: { label: "Element", type: "text", name: "label" },
      });
      expect(observed[0].gates).toEqual([]);

      const gates = getVisibilityGates(ExtendedElementModel, "label");
      expect(gates.map((gate) => gate.id)).toEqual([
        "featureFlag:show:element",
      ]);
      expect(
        metadataFor(ExtendedElementModel, "label", UIKeys.ELEMENT)
      ).toEqual({
        tag: "input",
        serialize: true,
        props: { label: "Element", type: "text", name: "label" },
      });

      const instance = new ExtendedElementModel({ label: "x" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      const field = shown.children?.find(
        (child) => child.props.name === "label"
      );
      expect(field).toBeDefined();
      expect(field?.tag).toBe("input");
      expect(field?.props.visibility?.hidden).toBe(false);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(childNames(flagOff)).toBeUndefined();
    });
  });

  describe("uiprop", () => {
    it("runs after prop metadata, preserves it, and appends a feature gate", () => {
      const observed: { args: unknown[]; prop: unknown; gates: string[] }[] =
        [];

      Decoration.for(UIDecoratorKeys.UI_PROP)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                prop: metadataFor(target, propertyKey, UIKeys.PROP),
                gates: gates.map((gate) => gate.id),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:prop",
                "show",
                (context) => context.evaluateFlag?.("prop") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedPropModel extends Model {
        @uiprop("emailAddress", true)
        email!: string;

        constructor(arg?: ModelArg<ExtendedPropModel>) {
          super(arg);
        }
      }

      expect(observed).toHaveLength(1);
      expect(observed[0].args).toEqual(["emailAddress", true]);
      expect(observed[0].prop).toEqual({
        name: "emailAddress",
        stringify: true,
      });
      expect(observed[0].gates).toEqual([]);

      const gates = getVisibilityGates(ExtendedPropModel, "email");
      expect(gates.map((gate) => gate.id)).toEqual([
        "featureFlag:show:prop",
      ]);
      expect(metadataFor(ExtendedPropModel, "email", UIKeys.PROP)).toEqual({
        name: "emailAddress",
        stringify: true,
      });

      const instance = new ExtendedPropModel({ email: "x@y.z" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(shown.item).toEqual({
        email: { name: "emailAddress", stringify: true },
      });

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(flagOff.item).toEqual({});
    });
  });

  describe("uichild", () => {
    it("runs after child metadata, receives cloned args, preserves it, and appends a feature gate", () => {
      const observed: {
        args: unknown[];
        child: unknown;
        gates: string[];
      }[] = [];

      Decoration.for(UIDecoratorKeys.UI_CHILD)
        .extend({
          decorator:
            (...args: any[]) =>
            (target: any, propertyKey?: string | symbol) => {
              const gates = getVisibilityGates(target, propertyKey);
              observed.push({
                args,
                child: metadataFor(target, propertyKey, UIKeys.CHILD),
                gates: gates.map((gate) => gate.id),
              });
              appendVisibilityGate(
                target,
                "featureFlag:show:child",
                "show",
                (context) => context.evaluateFlag?.("child") === true,
                propertyKey
              );
            },
        })
        .apply();

      @uimodel("decaf-child-form")
      @model()
      class ExtendedChildModel extends Model {
        @uielement("input")
        value!: string;

        constructor(arg?: ModelArg<ExtendedChildModel>) {
          super(arg);
        }
      }

      const childProps = { extra: true };

      @uimodel("decaf-crud-form")
      @model()
      class ExtendedChildParentModel extends Model {
        @uielement("input")
        title!: string;

        @uichild(ExtendedChildModel.name, "child-tag", childProps, true, true)
        child!: ExtendedChildModel;

        constructor(arg?: ModelArg<ExtendedChildParentModel>) {
          super(arg);
        }
      }

      const expectedChildMetadata = {
        tag: "child-tag",
        serialize: true,
        props: {
          extra: true,
          name: ExtendedChildModel.name,
          customTypes: ["Array"],
          multiple: true,
        },
      };

      expect(observed).toHaveLength(1);
      expect(observed[0].args[0]).toBe(ExtendedChildModel.name);
      expect(observed[0].args[1]).toBe("child-tag");
      expect(observed[0].args[2]).toEqual(childProps);
      expect(observed[0].args[2]).not.toBe(childProps);
      expect(observed[0].args[3]).toBe(true);
      expect(observed[0].args[4]).toBe(true);
      expect(observed[0].child).toEqual(expectedChildMetadata);
      expect(observed[0].gates).toEqual([]);

      const gates = getVisibilityGates(ExtendedChildParentModel, "child");
      expect(gates.map((gate) => gate.id)).toEqual([
        "featureFlag:show:child",
      ]);
      expect(
        metadataFor(ExtendedChildParentModel, "child", UIKeys.CHILD)
      ).toEqual(expectedChildMetadata);

      const instance = new ExtendedChildParentModel({ title: "parent" });
      const shown = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(
        shown.children?.some((child) => child.tag === "child-tag")
      ).toBe(true);

      const flagOff = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(
        flagOff.children?.some((child) => child.tag === "child-tag")
      ).toBeFalsy();
    });
  });
});

describe("no-extension metadata parity", () => {
  let registrySnapshot: DecorationRegistry;

  beforeEach(() => {
    registrySnapshot = snapshotDecorationRegistry();
    withoutExtensions();
  });

  afterEach(() => {
    restoreDecorationRegistry(registrySnapshot);
  });

  it("keeps visibleIf property and class gate metadata unchanged", () => {
    @uimodel("decaf-crud-form")
    @model()
    @visibleIf(({ operation }) => operation === OperationKeys.READ, {
      id: "class-read-only",
    })
    class PlainVisibleIfModel extends Model {
      @uielement("input")
      @visibleIf(({ operation }) => operation === OperationKeys.READ, {
        id: "read-only",
      })
      readOnly!: string;

      constructor(arg?: ModelArg<PlainVisibleIfModel>) {
        super(arg);
      }
    }

    expect(getVisibilityGates(PlainVisibleIfModel, "readOnly")).toEqual([
      { id: "read-only", kind: "show", predicate: expect.any(Function) },
    ]);
    expect(getVisibilityGates(PlainVisibleIfModel)).toEqual([
      {
        id: "class-read-only",
        kind: "show",
        predicate: expect.any(Function),
      },
    ]);
    for (const key of [
      UIKeys.HIDDEN,
      UIKeys.HIDE_FOR,
      UIKeys.SHOW_FOR,
      UIKeys.RENDER_IF,
    ]) {
      expect(metadataFor(PlainVisibleIfModel, "readOnly", key)).toBeUndefined();
    }
  });

  it("keeps hideOn metadata and gate unchanged, including hidden()", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainHideOnModel extends Model {
      @uielement("input")
      @hideOn(OperationKeys.CREATE)
      hiddenOnCreate!: string;

      @uielement("input")
      @hidden()
      alwaysHidden!: string;

      constructor(arg?: ModelArg<PlainHideOnModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainHideOnModel, "hiddenOnCreate", UIKeys.HIDDEN)).toEqual([
      OperationKeys.CREATE,
    ]);
    expect(getVisibilityGates(PlainHideOnModel, "hiddenOnCreate")).toEqual([
      { id: "hideOn:create", kind: "hide", predicate: expect.any(Function) },
    ]);
    expect(metadataFor(PlainHideOnModel, "alwaysHidden", UIKeys.HIDDEN)).toEqual(
      [
        OperationKeys.CREATE,
        OperationKeys.READ,
        OperationKeys.UPDATE,
        OperationKeys.DELETE,
      ]
    );
    expect(getVisibilityGates(PlainHideOnModel, "alwaysHidden")).toEqual([
      {
        id: "hideOn:create,read,update,delete",
        kind: "hide",
        predicate: expect.any(Function),
      },
    ]);
    for (const prop of ["hiddenOnCreate", "alwaysHidden"]) {
      for (const key of [
        UIKeys.HIDE_FOR,
        UIKeys.SHOW_FOR,
        UIKeys.RENDER_IF,
      ]) {
        expect(metadataFor(PlainHideOnModel, prop, key)).toBeUndefined();
      }
    }
  });

  it("keeps hideFor metadata and gate unchanged", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainHideForModel extends Model {
      @uielement("input")
      @hideFor("tenant:beta")
      hiddenForBeta!: string;

      constructor(arg?: ModelArg<PlainHideForModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainHideForModel, "hiddenForBeta", UIKeys.HIDE_FOR)).toEqual([
      "tenant:beta",
    ]);
    const gates = getVisibilityGates(PlainHideForModel, "hiddenForBeta");
    expect(gates).toEqual([
      { id: "hideFor:tenant:beta", kind: "hide", predicate: expect.any(Function) },
    ]);
    expect(
      gates[0].predicate({
        target: PlainHideForModel,
        namespaces: new Set(["tenant:beta"]),
      })
    ).toBe(false);
    expect(
      gates[0].predicate({
        target: PlainHideForModel,
        namespaces: new Set(["tenant:alpha"]),
      })
    ).toBe(true);
    for (const key of [UIKeys.HIDDEN, UIKeys.SHOW_FOR, UIKeys.RENDER_IF]) {
      expect(
        metadataFor(PlainHideForModel, "hiddenForBeta", key)
      ).toBeUndefined();
    }
  });

  it("keeps showFor metadata and gate unchanged, including the empty shorthand", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainShowForModel extends Model {
      @uielement("input")
      @showFor("tenant:alpha")
      alphaOnly!: string;

      @uielement("input")
      @showFor()
      showAll!: string;

      constructor(arg?: ModelArg<PlainShowForModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainShowForModel, "alphaOnly", UIKeys.SHOW_FOR)).toEqual([
      "tenant:alpha",
    ]);
    expect(getVisibilityGates(PlainShowForModel, "alphaOnly")).toEqual([
      { id: "showFor:tenant:alpha", kind: "show", predicate: expect.any(Function) },
    ]);
    expect(metadataFor(PlainShowForModel, "showAll", UIKeys.SHOW_FOR)).toBeUndefined();
    expect(getVisibilityGates(PlainShowForModel, "showAll")).toEqual([
      { id: "showFor:empty", kind: "show", predicate: expect.any(Function) },
    ]);
    for (const prop of ["alphaOnly", "showAll"]) {
      for (const key of [UIKeys.HIDDEN, UIKeys.HIDE_FOR, UIKeys.RENDER_IF]) {
        expect(metadataFor(PlainShowForModel, prop, key)).toBeUndefined();
      }
    }
  });

  it("writes SHOW_FOR (not RENDER_IF) for renderIf", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainRenderIfModel extends Model {
      @uielement("input")
      @renderIf("tenant:alpha")
      alphaOnly!: string;

      constructor(arg?: ModelArg<PlainRenderIfModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainRenderIfModel, "alphaOnly", UIKeys.SHOW_FOR)).toEqual([
      "tenant:alpha",
    ]);
    expect(metadataFor(PlainRenderIfModel, "alphaOnly", UIKeys.RENDER_IF)).toBeUndefined();
    expect(getVisibilityGates(PlainRenderIfModel, "alphaOnly")).toEqual([
      { id: "showFor:tenant:alpha", kind: "show", predicate: expect.any(Function) },
    ]);
    for (const key of [UIKeys.HIDDEN, UIKeys.HIDE_FOR]) {
      expect(metadataFor(PlainRenderIfModel, "alphaOnly", key)).toBeUndefined();
    }
  });

  it("keeps uielement metadata shape unchanged", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainElementModel extends Model {
      @uielement("input", { label: "Name", type: "text" })
      name!: string;

      constructor(arg?: ModelArg<PlainElementModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainElementModel, "name", UIKeys.ELEMENT)).toEqual({
      tag: "input",
      serialize: false,
      props: { label: "Name", type: "text", name: "name" },
    });
    expect(getVisibilityGates(PlainElementModel, "name")).toEqual([]);
    expect(metadataFor(PlainElementModel, "name", UIKeys.PROP)).toBeUndefined();
    expect(metadataFor(PlainElementModel, "name", UIKeys.CHILD)).toBeUndefined();
  });

  it("keeps uiprop metadata shape unchanged", () => {
    @uimodel("decaf-crud-form")
    @model()
    class PlainPropModel extends Model {
      @uiprop("emailAddress", true)
      email!: string;

      @uiprop()
      plain!: string;

      constructor(arg?: ModelArg<PlainPropModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainPropModel, "email", UIKeys.PROP)).toEqual({
      name: "emailAddress",
      stringify: true,
    });
    expect(metadataFor(PlainPropModel, "plain", UIKeys.PROP)).toEqual({
      name: "plain",
      stringify: false,
    });
    expect(getVisibilityGates(PlainPropModel, "email")).toEqual([]);
  });

  it("keeps uichild metadata shape unchanged", () => {
    @uimodel("decaf-child-form")
    @model()
    class PlainChildModel extends Model {
      @uielement("input")
      value!: string;

      constructor(arg?: ModelArg<PlainChildModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    class PlainChildParentModel extends Model {
      @uichild(PlainChildModel.name, "child-tag", { extra: true }, true, true)
      child!: PlainChildModel;

      constructor(arg?: ModelArg<PlainChildParentModel>) {
        super(arg);
      }
    }

    expect(metadataFor(PlainChildParentModel, "child", UIKeys.CHILD)).toEqual({
      tag: "child-tag",
      serialize: true,
      props: {
        extra: true,
        name: PlainChildModel.name,
        customTypes: ["Array"],
        multiple: true,
      },
    });
    expect(getVisibilityGates(PlainChildParentModel, "child")).toEqual([]);
    expect(
      metadataFor(PlainChildParentModel, "child", UIKeys.ELEMENT)
    ).toBeUndefined();
  });
});
