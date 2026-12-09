import { it } from "@decaf-ts/for-testing";
import {
  appendVisibilityGate,
  FieldDefinition,
  getVisibilityGates,
  hideFor,
  hideOn,
  hidden,
  renderIf,
  RenderingEngine,
  showFor,
  UIKeys,
  uichild,
  uielement,
  uimodel,
  visibleIf,
} from "../../src";
import {
  model,
  Model,
  ModelArg,
  required,
} from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";
import { DecorationKeys, Metadata } from "@decaf-ts/decoration";

class VisibilityTestEngine extends RenderingEngine<void> {
  constructor() {
    super("visibility-gates-test");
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

const engine = new VisibilityTestEngine();

function childNames(def: FieldDefinition<void>): string[] | undefined {
  return def.children?.map((child) => child.props.name as string);
}

describe("UI visibility gates", () => {
  it("exposes the C1 metadata key verbatim", () => {
    expect(UIKeys.VISIBILITY_GATES).toBe("ui.visibility-gates");
  });

  describe("visibleIf base", () => {
    @uimodel("decaf-crud-form")
    @model()
    class VisibleIfModel extends Model {
      @uielement("input")
      @visibleIf(({ operation }) => operation === OperationKeys.READ, {
        id: "read-only",
      })
      readOnly!: string;

      @uielement("input")
      @visibleIf(
        [
          ({ operation }) => operation === OperationKeys.READ,
          ({ namespaces }) => namespaces.has("tenant:a"),
        ],
        { id: "read-and-tenant" }
      )
      combined!: string;

      constructor(arg?: ModelArg<VisibleIfModel>) {
        super(arg);
      }
    }

    it("applies class and property predicates through the engine", () => {
      const modelInstance = new VisibleIfModel({
        readOnly: "x",
        combined: "y",
      });

      const read = engine.render(modelInstance, {
        operation: OperationKeys.READ,
        namespaces: ["tenant:a"],
      });
      expect(childNames(read)).toEqual(["readOnly", "combined"]);

      const update = engine.render(modelInstance, {
        operation: OperationKeys.UPDATE,
        namespaces: ["tenant:a"],
      });
      expect(childNames(update)).toBeUndefined();
    });

    it("ANDs multiple predicate gates", () => {
      const modelInstance = new VisibleIfModel({
        readOnly: "x",
        combined: "y",
      });

      const readOnlyRead = engine.render(modelInstance, {
        operation: OperationKeys.READ,
        namespace: "tenant:other",
      });
      expect(childNames(readOnlyRead)).toEqual(["readOnly"]);

      const both = engine.render(modelInstance, {
        operation: OperationKeys.READ,
        namespace: "tenant:a",
      });
      expect(childNames(both)).toEqual(["readOnly", "combined"]);
    });

    it("accepts method targets", () => {
      @uimodel("decaf-crud-form")
      @model()
      class MethodModel extends Model {
        method(): string {
          return "x";
        }

        constructor(arg?: ModelArg<MethodModel>) {
          super(arg);
        }
      }

      visibleIf(() => true, { id: "method-gate" })(
        MethodModel.prototype,
        "method"
      );
      expect(
        getVisibilityGates(MethodModel, "method").map((gate) => gate.id)
      ).toEqual(["method-gate"]);
    });

    it("dedupes gates by id and is declaration-order independent", () => {
      @uimodel("decaf-crud-form")
      @model()
      class OrderModel extends Model {
        @uielement("input")
        field!: string;

        constructor(arg?: ModelArg<OrderModel>) {
          super(arg);
        }
      }

      const first = ({ operation }: any) => operation === OperationKeys.READ;
      const second = ({ namespaces }: any) => namespaces.has("tenant:a");
      const forward = new OrderModel({ field: "x" });

      visibleIf(first, { id: "first" })(
        Object.getPrototypeOf(forward),
        "field"
      );
      visibleIf(second, { id: "second" })(
        Object.getPrototypeOf(forward),
        "field"
      );
      visibleIf(first, { id: "first" })(
        Object.getPrototypeOf(forward),
        "field"
      );

      expect(
        getVisibilityGates(OrderModel, "field").map((gate) => gate.id)
      ).toEqual(["first", "second"]);

      @uimodel("decaf-crud-form")
      @model()
      class ReverseOrderModel extends Model {
        @uielement("input")
        field!: string;

        constructor(arg?: ModelArg<ReverseOrderModel>) {
          super(arg);
        }
      }

      visibleIf(second, { id: "second" })(
        Object.getPrototypeOf(new ReverseOrderModel()),
        "field"
      );
      visibleIf(first, { id: "first" })(
        Object.getPrototypeOf(new ReverseOrderModel()),
        "field"
      );

      expect(
        getVisibilityGates(ReverseOrderModel, "field")
          .map((gate) => gate.id)
          .sort()
      ).toEqual(["first", "second"]);

      const forwardVisible = childNames(
        engine.render(forward, {
          operation: OperationKeys.READ,
          namespace: "tenant:a",
        })
      );
      const reverseVisible = childNames(
        engine.render(new ReverseOrderModel({ field: "x" }), {
          operation: OperationKeys.READ,
          namespace: "tenant:a",
        })
      );
      expect(forwardVisible).toEqual(["field"]);
      expect(reverseVisible).toEqual(["field"]);
    });
  });

  describe("existing decorators keep their semantics", () => {
    @uimodel("decaf-crud-form")
    @model()
    class WrapperModel extends Model {
      @uielement("input")
      @hideOn(OperationKeys.CREATE)
      hiddenOnCreate!: string;

      @uielement("input")
      @hideFor("tenant:beta")
      hiddenForBeta!: string;

      @uielement("input")
      @renderIf("tenant:alpha")
      onlyForAlpha!: string;

      @uielement("input")
      @hidden()
      alwaysHidden!: string;

      constructor(arg?: ModelArg<WrapperModel>) {
        super(arg);
      }
    }

    it("hidden alias keeps the field present but DOM-hidden in every operation", () => {
      const instance = new WrapperModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        onlyForAlpha: "c",
        alwaysHidden: "d",
      });
      const def = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      const names = childNames(def);
      expect(names).toEqual([
        "hiddenOnCreate",
        "hiddenForBeta",
        "onlyForAlpha",
        "alwaysHidden",
      ]);
      const alwaysHidden = def.children?.find(
        (child) => child.props.name === "alwaysHidden"
      );
      expect(alwaysHidden?.props.visibility?.hidden).toBe(true);
      // Authored visibility is an input and is never emitted.
      expect(alwaysHidden?.props.hidden).toBeUndefined();
      expect(alwaysHidden?.hideSatisfied).toBeUndefined();
    });

    it("hideOn keeps the field present but hidden during the requested operation", () => {
      const instance = new WrapperModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        onlyForAlpha: "c",
        alwaysHidden: "d",
      });
      const def = engine.render(instance, {
        operation: OperationKeys.CREATE,
        namespace: "tenant:alpha",
      });
      const hiddenOnCreate = def.children?.find(
        (child) => child.props.name === "hiddenOnCreate"
      );
      expect(hiddenOnCreate).toBeDefined();
      expect(hiddenOnCreate?.props.visibility?.hidden).toBe(true);
      expect(hiddenOnCreate?.props.hidden).toBeUndefined();

      const read = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      const visibleOnCreate = read.children?.find(
        (child) => child.props.name === "hiddenOnCreate"
      );
      expect(visibleOnCreate?.props.visibility?.hidden).toBe(false);
      expect(visibleOnCreate?.props.hidden).toBeUndefined();
    });

    it("carries the includeHidden opt-in through global props to hidden fields", () => {
      const instance = new WrapperModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        onlyForAlpha: "c",
        alwaysHidden: "d",
      });
      const def = engine.render(instance, {
        operation: OperationKeys.CREATE,
        namespace: "tenant:alpha",
        includeHidden: true,
      });
      expect(def.props.includeHidden).toBe(true);
      const hiddenOnCreate = def.children?.find(
        (child) => child.props.name === "hiddenOnCreate"
      );
      expect(hiddenOnCreate?.props.visibility?.hidden).toBe(true);
      expect(hiddenOnCreate?.props.hidden).toBeUndefined();
      expect(hiddenOnCreate?.props.includeHidden).toBe(true);
    });

    it("hideFor keeps the field present while renderIf removes it", () => {
      const instance = new WrapperModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        onlyForAlpha: "c",
        alwaysHidden: "d",
      });
      const beta = engine.render(instance, {
        operation: OperationKeys.READ,
        namespaces: ["tenant:beta"],
      });
      const hiddenForBeta = beta.children?.find(
        (child) => child.props.name === "hiddenForBeta"
      );
      expect(hiddenForBeta).toBeDefined();
      expect(hiddenForBeta?.props.visibility?.hidden).toBe(true);
      // hideFor authors a namespace gate, not an authored `hidden` value.
      expect(hiddenForBeta?.props.hidden).toBeUndefined();
      expect(childNames(beta)).not.toContain("onlyForAlpha");
    });

    it("uiIsHidden sees hide gates but not show gates", () => {
      expect(Model.uiIsHidden(WrapperModel, "hiddenOnCreate")).toBe(true);
      expect(Model.uiIsHidden(WrapperModel, "hiddenForBeta")).toBe(true);
      expect(Model.uiIsHidden(WrapperModel, "onlyForAlpha")).toBe(false);
      expect(Model.uiIsHiddenOn(
        WrapperModel,
        "hiddenOnCreate",
        OperationKeys.CREATE
      )).toBe(true);
      expect(Model.uiIsHiddenOn(
        WrapperModel,
        "hiddenOnCreate",
        OperationKeys.READ
      )).toBe(false);
    });
  });

  describe("hidden vs renderIf", () => {
    @uimodel("decaf-crud-form")
    @model()
    class HiddenVsRenderIfModel extends Model {
      @uielement("input")
      @hidden()
      alwaysHidden!: string;

      @uielement("input")
      @renderIf("tenant:alpha")
      alphaOnly!: string;

      constructor(arg?: ModelArg<HiddenVsRenderIfModel>) {
        super(arg);
      }
    }

    const metadataFor = (prop: string, key: string) =>
      Metadata.get(
        HiddenVsRenderIfModel,
        Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, prop, key)
      );

    it("hidden authors HIDDEN metadata and keeps the definition hidden", () => {
      expect(metadataFor("alwaysHidden", UIKeys.HIDDEN)).toEqual([
        OperationKeys.CREATE,
        OperationKeys.READ,
        OperationKeys.UPDATE,
        OperationKeys.DELETE,
      ]);
      expect(metadataFor("alwaysHidden", UIKeys.SHOW_FOR)).toBeUndefined();

      const def = engine.render(
        new HiddenVsRenderIfModel({ alwaysHidden: "x", alphaOnly: "y" }),
        { operation: OperationKeys.READ, namespace: "tenant:beta" }
      );
      const field = def.children?.find(
        (child) => child.props.name === "alwaysHidden"
      );
      // A hide gate keeps the definition in the tree.
      expect(field).toBeDefined();
      expect(field?.props.visibility?.hidden).toBe(true);
    });

    it("renderIf authors SHOW_FOR metadata and omits the definition", () => {
      expect(metadataFor("alphaOnly", UIKeys.SHOW_FOR)).toEqual([
        "tenant:alpha",
      ]);
      expect(metadataFor("alphaOnly", UIKeys.HIDDEN)).toBeUndefined();
      expect(metadataFor("alphaOnly", UIKeys.RENDER_IF)).toBeUndefined();

      const beta = engine.render(
        new HiddenVsRenderIfModel({ alwaysHidden: "x", alphaOnly: "y" }),
        { operation: OperationKeys.READ, namespace: "tenant:beta" }
      );
      // A show gate removes the definition entirely.
      expect(childNames(beta)).not.toContain("alphaOnly");

      const alpha = engine.render(
        new HiddenVsRenderIfModel({ alwaysHidden: "x", alphaOnly: "y" }),
        { operation: OperationKeys.READ, namespace: "tenant:alpha" }
      );
      const field = alpha.children?.find(
        (child) => child.props.name === "alphaOnly"
      );
      expect(field).toBeDefined();
      expect(field?.props.visibility?.hidden).toBe(false);
    });
  });

  describe("whole-class gate", () => {
    @uimodel("decaf-crud-form")
    @model()
    @showFor("tenant:alpha")
    class ClassGatedModel extends Model {
      @uielement("input")
      name!: string;

      constructor(arg?: ModelArg<ClassGatedModel>) {
        super(arg);
      }
    }

    it("writes class metadata without a pseudo-property (probe A)", () => {
      const gates = Metadata.get(
        ClassGatedModel,
        UIKeys.VISIBILITY_GATES
      ) as unknown[];
      expect(Array.isArray(gates)).toBe(true);
      expect(gates).toHaveLength(1);
      expect((gates[0] as any).kind).toBe("show");

      expect(
        Metadata.get(ClassGatedModel, "ui.properties.show-for")
      ).toBeUndefined();
      const properties =
        (Metadata.get(ClassGatedModel, "ui.properties") as Record<
          string,
          unknown
        >) || {};
      expect(properties["show-for"]).toBeUndefined();
      expect(properties["undefined"]).toBeUndefined();

      expect(() =>
        engine.render(new ClassGatedModel({ name: "x" }), {})
      ).not.toThrow();
    });

    it("render-denies the whole component when the class show gate denies", () => {
      const hiddenDef = engine.render(new ClassGatedModel({ name: "x" }), {
        operation: OperationKeys.READ,
      });
      expect(hiddenDef.renderSatisfied).toBe(false);
      expect(hiddenDef.props.visibility?.hidden).toBe(false);
      expect(hiddenDef.props.hidden).toBeUndefined();
      expect(hiddenDef.children).toBeUndefined();

      const visibleDef = engine.render(new ClassGatedModel({ name: "x" }), {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      expect(visibleDef.renderSatisfied).toBe(true);
      expect(visibleDef.props.visibility?.hidden).toBe(false);
      expect(visibleDef.props.hidden).toBeUndefined();
      expect(childNames(visibleDef)).toEqual(["name"]);
    });

    it("hide-denies the whole component but keeps its children in the definition", () => {
      @uimodel("decaf-crud-form")
      @model()
      @hideFor("tenant:blocked")
      class ClassHideModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<ClassHideModel>) {
          super(arg);
        }
      }

      const hiddenDef = engine.render(new ClassHideModel({ name: "x" }), {
        operation: OperationKeys.READ,
        namespace: "tenant:blocked",
      });
      expect(hiddenDef.renderSatisfied).toBe(true);
      expect(hiddenDef.props.visibility?.hidden).toBe(true);
      // hideFor authors no `hidden` value, so authored metadata stays unset.
      expect(hiddenDef.props.hidden).toBeUndefined();
      expect(childNames(hiddenDef)).toEqual(["name"]);

      const visibleDef = engine.render(new ClassHideModel({ name: "x" }), {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      expect(visibleDef.props.visibility?.hidden).toBe(false);
      expect(visibleDef.props.hidden).toBeUndefined();
      expect(childNames(visibleDef)).toEqual(["name"]);
    });

    it("combines class and field gates", () => {
      @uimodel("decaf-crud-form")
      @model()
      @showFor("tenant:alpha")
      class CombinedModel extends Model {
        @uielement("input")
        @hideOn(OperationKeys.UPDATE)
        name!: string;

        @uielement("input")
        other!: string;

        constructor(arg?: ModelArg<CombinedModel>) {
          super(arg);
        }
      }

      const classDenied = engine.render(
        new CombinedModel({ name: "x", other: "y" }),
        { operation: OperationKeys.UPDATE }
      );
      expect(classDenied.renderSatisfied).toBe(false);
      expect(classDenied.children).toBeUndefined();

      const fieldHidden = engine.render(
        new CombinedModel({ name: "x", other: "y" }),
        { operation: OperationKeys.UPDATE, namespace: "tenant:alpha" }
      );
      expect(childNames(fieldHidden)).toEqual(["name", "other"]);
      const nameField = fieldHidden.children?.find(
        (child) => child.props.name === "name"
      );
      expect(nameField?.props.visibility?.hidden).toBe(true);
      expect(nameField?.props.hidden).toBeUndefined();

      const visible = engine.render(
        new CombinedModel({ name: "x", other: "y" }),
        { operation: OperationKeys.READ, namespace: "tenant:alpha" }
      );
      expect(childNames(visible)).toEqual(["name", "other"]);
    });
  });

  describe("nested children", () => {
    @uimodel("decaf-crud-form")
    @model()
    @hideFor("tenant:blocked")
    class GatedChildModel extends Model {
      @uielement("input")
      value!: string;

      @uielement("input")
      @hideOn(OperationKeys.READ)
      secret!: string;

      constructor(arg?: ModelArg<GatedChildModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    class NestedParentModel extends Model {
      @uielement("input")
      name!: string;

      @uichild(GatedChildModel.name, "fieldset-gated-child")
      child!: GatedChildModel;

      constructor(arg?: ModelArg<NestedParentModel>) {
        super(arg);
      }
    }

    it("keeps a hide-denied nested child and marks its container hidden", () => {
      const instance = new NestedParentModel({ name: "parent" });
      const def = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:blocked",
      });
      expect(childNames(def)).toEqual(["name", "GatedChildModel"]);
      const container = def.children?.find(
        (child) => child.tag === "fieldset-gated-child"
      );
      expect(container).toBeDefined();
      expect(container?.props.visibility?.hidden).toBe(true);
      // hideFor authored no `hidden`, so the engine leaves it unset.
      expect(container?.props.hidden).toBeUndefined();

      // The contract is recursive: every returned descendant -- not only the
      // root and its direct children -- carries a resolved boolean.
      const descendants = (container?.children || []).flatMap((child) => [
        child,
        ...(child.children || []),
      ]);
      expect(descendants.length).toBeGreaterThan(0);
      for (const descendant of descendants) {
        expect(typeof descendant.props.visibility?.hidden).toBe("boolean");
      }

      // Authored gates are resolved per definition, so a field hidden for the
      // active operation stays hidden inside a visible container.
      const secret = container?.children?.find(
        (child) => child.props.name === "secret"
      );
      const value = container?.children?.find(
        (child) => child.props.name === "value"
      );
      expect(secret?.props.visibility.hidden).toBe(true);
      expect(value?.props.visibility.hidden).toBe(false);
    });

    it("renders the nested child when its class gate allows it", () => {
      const instance = new NestedParentModel({ name: "parent" });
      const def = engine.render(instance, {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      expect(childNames(def)).toEqual(["name", "GatedChildModel"]);
    });
  });

  describe("UI definition requirement for gated properties", () => {
    @uimodel("decaf-crud-form")
    @model()
    class GatedElementChildModel extends Model {
      @uielement("input")
      value!: string;

      constructor(arg?: ModelArg<GatedElementChildModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    class GatedChildPropertyModel extends Model {
      @uichild(GatedElementChildModel.name, "fieldset-gated-property")
      @hideOn(OperationKeys.CREATE)
      child!: GatedElementChildModel;

      constructor(arg?: ModelArg<GatedChildPropertyModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    class NoUiDefinitionModel extends Model {
      @hideOn(OperationKeys.CREATE)
      value!: string;

      constructor(arg?: ModelArg<NoUiDefinitionModel>) {
        super(arg);
      }
    }

    it("accepts @uichild as the UI definition for a gated property", () => {
      const def = engine.render(
        new GatedChildPropertyModel({ child: new GatedElementChildModel({ value: "x" }) }),
        { operation: OperationKeys.READ }
      );
      const container = def.children?.find(
        (child) => child.tag === "fieldset-gated-property"
      );
      expect(container).toBeDefined();
      expect(container?.props.visibility?.hidden).toBe(false);
    });

    it("throws when a gated property has no UI definition", () => {
      expect(() =>
        engine.render(new NoUiDefinitionModel({ value: "x" }), {
          operation: OperationKeys.READ,
        })
      ).toThrow(/No @uielement or @uichild found/);
    });
  });

  describe("feature-flag style gates", () => {
    it("evaluates positive and negated predicates with kind", () => {
      @uimodel("decaf-crud-form")
      @model()
      class FeatureModel extends Model {
        @uielement("input")
        @visibleIf((context) => context.evaluateFlag?.("billing") ?? false, {
          id: "feature:billing:show",
          kind: "show",
        })
        billing!: string;

        constructor(arg?: ModelArg<FeatureModel>) {
          super(arg);
        }
      }

      const instance = new FeatureModel({ billing: "x" });
      const enabled = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(childNames(enabled)).toEqual(["billing"]);

      const disabled = engine.render(instance, {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(childNames(disabled)).toBeUndefined();
    });

    it("render-denies a class when a show predicate throws", () => {
      @uimodel("decaf-crud-form")
      @model()
      class ThrowingClassModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<ThrowingClassModel>) {
          super(arg);
        }
      }

      appendVisibilityGate(
        ThrowingClassModel,
        "feature:throws",
        "show",
        () => {
          throw new Error("provider unavailable");
        }
      );

      const def = engine.render(new ThrowingClassModel({ name: "x" }), {});
      expect(def.renderSatisfied).toBe(false);
      expect(def.props.visibility?.hidden).toBe(false);
      expect(def.props.hidden).toBeUndefined();
      expect(def.children).toBeUndefined();
    });

    it("consumes raw C1-shaped gates without the helper", () => {
      @uimodel("decaf-crud-form")
      @model()
      class RawGateModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<RawGateModel>) {
          super(arg);
        }
      }

      expect(Metadata.key("ui", "visibility-gates")).toBe(
        UIKeys.VISIBILITY_GATES
      );

      Metadata.set(RawGateModel, Metadata.key("ui", "visibility-gates"), [
        {
          id: "featureFlag:show:billing:any",
          kind: "show",
          predicate: (context: any) =>
            context.evaluateFlag?.("billing") === true,
        },
      ]);
      Metadata.set(
        RawGateModel,
        Metadata.key("ui", "properties", "name", "visibility-gates"),
        [
          {
            id: "featureFlag:hide:kill:any",
            kind: "hide",
            predicate: (context: any) =>
              context.evaluateFlag?.("kill") !== true,
          },
        ]
      );

      const shown = engine.render(new RawGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: (key: string) =>
          key === "billing" ? true : false,
      });
      expect(childNames(shown)).toEqual(["name"]);

      const billingOff = engine.render(new RawGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(billingOff.renderSatisfied).toBe(false);
      expect(billingOff.children).toBeUndefined();

      const killOn = engine.render(new RawGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: (key: string) => key === "billing" || key === "kill",
      });
      // Feature-flag gates default to render gates: a denied feature-flag
      // "hide" gate removes the field instead of leaving a hidden attribute.
      expect(childNames(killOn)).toBeUndefined();
      expect(killOn.children).toBeUndefined();

      const killOff = engine.render(new RawGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: (key: string) => key === "billing",
      });
      expect(childNames(killOff)).toEqual(["name"]);
      const killOffField = killOff.children?.find(
        (child) => child.props.name === "name"
      );
      expect(killOffField?.props.visibility?.hidden).toBe(false);
      expect(killOffField?.props.hidden).toBeUndefined();
    });

    it("supports hide gates written by integrations", () => {
      @uimodel("decaf-crud-form")
      @model()
      class HideGateModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<HideGateModel>) {
          super(arg);
        }
      }

      appendVisibilityGate(
        HideGateModel.prototype,
        "feature:kill-switch",
        "hide",
        (context) => !(context.evaluateFlag?.("kill-switch") ?? false),
        "name"
      );

      const shown = engine.render(new HideGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: () => false,
      });
      expect(childNames(shown)).toEqual(["name"]);

      const hidden = engine.render(new HideGateModel({ name: "x" }), {
        operation: OperationKeys.READ,
        evaluateFlag: () => true,
      });
      expect(childNames(hidden)).toEqual(["name"]);
      const hiddenField = hidden.children?.find(
        (child) => child.props.name === "name"
      );
      expect(hiddenField?.props.visibility?.hidden).toBe(true);
      // Integration hide gate authors no `hidden`, so authored metadata is unset.
      expect(hiddenField?.props.hidden).toBeUndefined();
    });

    it("resolves a throwing hide gate to hidden exactly once", () => {
      @uimodel("decaf-crud-form")
      @model()
      class ThrowingHideGateModel extends Model {
        @uielement("input")
        name!: string;

        constructor(arg?: ModelArg<ThrowingHideGateModel>) {
          super(arg);
        }
      }

      let calls = 0;
      appendVisibilityGate(
        ThrowingHideGateModel.prototype,
        "hide:throws",
        "hide",
        () => {
          calls += 1;
          throw new Error("gate provider unavailable");
        },
        "name"
      );

      const warn = jest
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      try {
        const def = engine.render(new ThrowingHideGateModel({ name: "x" }), {
          operation: OperationKeys.READ,
        });
        expect(childNames(def)).toEqual(["name"]);
        const field = def.children?.find(
          (child) => child.props.name === "name"
        );
        expect(field?.props.visibility?.hidden).toBe(true);
        // Resolved once during the render pass; consumers only read the boolean.
        expect(calls).toBe(1);
        for (let i = 0; i < 10; i += 1) {
          expect(field?.props.visibility?.hidden).toBe(true);
        }
        expect(calls).toBe(1);
      } finally {
        warn.mockRestore();
      }
    });
  });

  describe("mandatory fields under hide vs render gates", () => {
    @uimodel("decaf-crud-form")
    @model()
    class MandatoryFieldModel extends Model {
      @uielement("input")
      @required()
      @hideOn(OperationKeys.CREATE)
      hiddenRequired!: string;

      @uielement("input")
      @required()
      @showFor("tenant:alpha")
      renderRequired!: string;

      @uielement("input")
      always!: string;

      constructor(arg?: ModelArg<MandatoryFieldModel>) {
        super(arg);
      }
    }

    const mandatoryInstance = () =>
      new MandatoryFieldModel({
        hiddenRequired: "keep",
        renderRequired: "gated",
        always: "v",
      });

    it("keeps a hide-denied mandatory field with its required validator and value", () => {
      const def = engine.render(mandatoryInstance(), {
        operation: OperationKeys.CREATE,
        namespace: "tenant:alpha",
      });
      const field = def.children?.find(
        (child) => child.props.name === "hiddenRequired"
      );
      expect(field).toBeDefined();
      expect(field?.props.visibility?.hidden).toBe(true);
      expect(field?.props.hidden).toBeUndefined();
      expect(field?.props.required).toBe(true);
      expect(field?.props.value).toBe("keep");
      expect(childNames(def)).toContain("hiddenRequired");
    });

    it("drops a render-denied mandatory field from the definition entirely", () => {
      const def = engine.render(mandatoryInstance(), {
        operation: OperationKeys.READ,
        namespace: "tenant:beta",
      });
      expect(childNames(def)).not.toContain("renderRequired");
      expect(
        def.children?.some((child) => child.props.name === "renderRequired")
      ).toBe(false);
      const hiddenField = def.children?.find(
        (child) => child.props.name === "hiddenRequired"
      );
      expect(hiddenField?.props.visibility?.hidden).toBe(false);
      expect(hiddenField?.props.hidden).toBeUndefined();
    });

    it("includes the render-gated mandatory field once its gate allows", () => {
      const def = engine.render(mandatoryInstance(), {
        operation: OperationKeys.READ,
        namespace: "tenant:alpha",
      });
      const field = def.children?.find(
        (child) => child.props.name === "renderRequired"
      );
      expect(field).toBeDefined();
      expect(field?.props.required).toBe(true);
      expect(field?.props.visibility?.hidden).toBe(false);
      expect(field?.props.hidden).toBeUndefined();
    });
  });

  describe("class-level mandatory gates", () => {
    @uimodel("decaf-crud-form")
    @model()
    @hideFor("tenant:blocked")
    class ClassHideRequiredModel extends Model {
      @uielement("input")
      @required()
      name!: string;

      constructor(arg?: ModelArg<ClassHideRequiredModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    @showFor("tenant:alpha")
    class ClassRenderRequiredModel extends Model {
      @uielement("input")
      @required()
      name!: string;

      constructor(arg?: ModelArg<ClassRenderRequiredModel>) {
        super(arg);
      }
    }

    it("keeps descendant mandatory controls of a hide-denied class", () => {
      const def = engine.render(new ClassHideRequiredModel({ name: "" }), {
        operation: OperationKeys.READ,
        namespace: "tenant:blocked",
      });
      expect(def.renderSatisfied).toBe(true);
      expect(def.props.visibility?.hidden).toBe(true);
      expect(def.props.hidden).toBeUndefined();
      expect(def.children).toHaveLength(1);
      expect(def.children?.[0].props.required).toBe(true);
      // The child keeps its own (visible) decision; only the container hides.
      expect(def.children?.[0].props.visibility?.hidden).toBe(false);
      expect(def.children?.[0].props.hidden).toBeUndefined();
    });

    it("removes every descendant control of a render-denied class", () => {
      const def = engine.render(new ClassRenderRequiredModel({ name: "" }), {
        operation: OperationKeys.READ,
        namespace: "tenant:beta",
      });
      expect(def.renderSatisfied).toBe(false);
      expect(def.children).toBeUndefined();
      expect(def.props.visibility?.hidden).toBe(false);
      expect(def.props.hidden).toBeUndefined();
    });
  });

  describe("declaration order and class + field combinations", () => {
    @uimodel("decaf-crud-form")
    @model()
    class StackedHideOrderModel extends Model {
      @uielement("input")
      @hideOn(OperationKeys.CREATE)
      @hideFor("tenant:beta")
      forward!: string;

      @uielement("input")
      @hideFor("tenant:beta")
      @hideOn(OperationKeys.CREATE)
      reverse!: string;

      constructor(arg?: ModelArg<StackedHideOrderModel>) {
        super(arg);
      }
    }

    @uimodel("decaf-crud-form")
    @model()
    @hideFor("tenant:blocked")
    class ClassHideFieldComboModel extends Model {
      @uielement("input")
      @required()
      @hideOn(OperationKeys.CREATE)
      hidden!: string;

      @uielement("input")
      @required()
      @showFor("tenant:alpha")
      renderGated!: string;

      constructor(arg?: ModelArg<ClassHideFieldComboModel>) {
        super(arg);
      }
    }

    it("keeps stacked hide-gated fields in either declaration order", () => {
      const def = engine.render(
        new StackedHideOrderModel({ forward: "f", reverse: "r" }),
        { operation: OperationKeys.CREATE, namespace: "tenant:beta" }
      );
      expect(childNames(def)).toEqual(["forward", "reverse"]);
      for (const name of ["forward", "reverse"]) {
        const field = def.children?.find(
          (child) => child.props.name === name
        );
        expect(field?.props.visibility?.hidden).toBe(true);
        expect(field?.props.hidden).toBeUndefined();
      }
    });

    it("applies class hide and field gates independently", () => {
      const def = engine.render(
        new ClassHideFieldComboModel({ hidden: "h", renderGated: "r" }),
        { operation: OperationKeys.CREATE, namespace: "tenant:blocked" }
      );
      expect(def.props.visibility?.hidden).toBe(true);
      expect(def.props.hidden).toBeUndefined();
      expect(childNames(def)).toEqual(["hidden"]);
      const hidden = def.children?.find(
        (child) => child.props.name === "hidden"
      );
      expect(hidden?.props.visibility?.hidden).toBe(true);
      expect(hidden?.props.hidden).toBeUndefined();
      expect(hidden?.props.required).toBe(true);
    });
  });

  describe("model builder / Model.build consumption", () => {
    @uimodel("decaf-crud-form")
    @model()
    class GatedBuildModel extends Model {
      @uielement("input")
      @required()
      @hideOn(OperationKeys.CREATE)
      hiddenRequired!: string;

      @uielement("input")
      @required()
      @showFor("tenant:alpha")
      renderRequired!: string;

      @uielement("input")
      always!: string;

      constructor(arg?: ModelArg<GatedBuildModel>) {
        super(arg);
      }
    }

    it("builds a gated model with the full field set and no visibility leakage", () => {
      Model.register(GatedBuildModel);
      const built = Model.build(
        {
          hiddenRequired: "h",
          renderRequired: "r",
          always: "a",
        },
        GatedBuildModel.name
      ) as GatedBuildModel;
      expect(built).toBeInstanceOf(GatedBuildModel);
      expect(Model.isModel(built)).toBe(true);
      expect(built.hiddenRequired).toBe("h");
      expect(built.renderRequired).toBe("r");
      expect(built.always).toBe("a");
    });

    it("still enforces hide-denied required validators at the model level", () => {
      Model.register(GatedBuildModel);
      const empty = Model.build(
        {
          hiddenRequired: "",
          renderRequired: "r",
        },
        GatedBuildModel.name
      ) as GatedBuildModel;
      expect(Model.hasErrors(empty, false)).toBeDefined();

      const filled = Model.build(
        {
          hiddenRequired: "h",
          renderRequired: "r",
        },
        GatedBuildModel.name
      ) as GatedBuildModel;
      expect(Model.hasErrors(filled, false)).toBeFalsy();
    });
  });
});
