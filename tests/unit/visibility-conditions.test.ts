/**
 * @module tests/unit/visibility-conditions.test
 * @description Unit specs for `@showWhen` / `@hiddenWhen` value-driven visibility conditions.
 * @summary Covers decorator metadata, the exposed `props.visibility.when` output, combination
 * with operation gates and `includeHidden`, the `@uichild` requirement, and invalid conditions.
 */
import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";
import {
  FieldDefinition,
  getUIAttributeKey,
  getVisibilityConditions,
  hideOn,
  hiddenWhen,
  RenderingEngine,
  showWhen,
  UIKeys,
  uichild,
  uielement,
  uimodel,
  type UIVisibilityCondition,
} from "../../src";

class ConditionTestEngine extends RenderingEngine<void> {
  constructor() {
    super("visibility-conditions-test");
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

const engine = new ConditionTestEngine();

function childByName(
  def: FieldDefinition<void>,
  name: string
): FieldDefinition<void> | undefined {
  return def.children?.find((child) => child.props.name === name);
}

const showCondition: UIVisibilityCondition = {
  field: "notify",
  equals: true,
};
const hideCondition: UIVisibilityCondition = {
  predicate: (value) => Boolean((value as { notify?: boolean })?.notify),
};

@uimodel("decaf-crud-form")
@model()
class ConditionModel extends Model {
  @uielement("input")
  notify!: boolean;

  @uielement("input")
  @showWhen(showCondition)
  @hiddenWhen(hideCondition)
  notifyMessage!: string;

  @uielement("input")
  @hideOn(OperationKeys.CREATE)
  @showWhen(showCondition)
  hiddenOnCreate!: string;

  @uielement("input")
  @showWhen({ field: "notify", notEquals: true, predicate: (v) => !v })
  inverted!: string;

  constructor(arg?: ModelArg<ConditionModel>) {
    super(arg);
  }
}

@uimodel("condition-child-form")
@model()
class ConditionChildModel extends Model {
  @uielement("input")
  name!: string;

  constructor(arg?: ModelArg<ConditionChildModel>) {
    super(arg);
  }
}

@uimodel("condition-parent-form")
@model()
class ConditionParentModel extends Model {
  @uielement("input")
  notify!: boolean;

  @uichild(ConditionChildModel.name, "condition-child-component")
  @showWhen(showCondition)
  child?: ConditionChildModel;

  constructor(arg?: ModelArg<ConditionParentModel>) {
    super(arg);
  }
}

@uimodel("condition-invalid-form")
@model()
class NoElementModel extends Model {
  @showWhen(showCondition)
  gated!: string;

  constructor(arg?: ModelArg<NoElementModel>) {
    super(arg);
  }
}

describe("showWhen / hiddenWhen", () => {
  it("records each condition under its dedicated property metadata key", () => {
    expect(
      Metadata.get(
        ConditionModel,
        getUIAttributeKey("notifyMessage", UIKeys.SHOW_WHEN)
      )
    ).toEqual(showCondition);
    expect(
      Metadata.get(
        ConditionModel,
        getUIAttributeKey("notifyMessage", UIKeys.HIDDEN_WHEN)
      )
    ).toEqual(hideCondition);
    expect(getVisibilityConditions(ConditionModel, "notifyMessage")).toEqual({
      show: showCondition,
      hidden: hideCondition,
    });
    expect(getVisibilityConditions(ConditionModel, "notify")).toBeUndefined();
  });

  it("exposes the declared conditions on props.visibility.when without evaluating them", () => {
    const def = engine.render(
      new ConditionModel({
        notify: true,
        notifyMessage: "on",
        hiddenOnCreate: "x",
        inverted: "y",
      }),
      { operation: OperationKeys.READ }
    );
    const message = childByName(def, "notifyMessage");
    expect(message?.props.visibility?.hidden).toBe(false);
    expect(message?.props.visibility?.when).toEqual({
      show: showCondition,
      hidden: hideCondition,
    });
    expect(message?.props.hidden).toBeUndefined();

    const inverted = childByName(def, "inverted");
    expect(inverted?.props.visibility?.hidden).toBe(false);
    expect(inverted?.props.visibility?.when).toEqual({
      show: { field: "notify", notEquals: true, predicate: expect.any(Function) },
    });
  });

  it("keeps the static hidden decision authoritative beside the condition", () => {
    const create = engine.render(
      new ConditionModel({
        notify: true,
        notifyMessage: "on",
        hiddenOnCreate: "x",
        inverted: "y",
      }),
      { operation: OperationKeys.CREATE }
    );
    const gated = childByName(create, "hiddenOnCreate");
    expect(gated?.props.visibility?.hidden).toBe(true);
    expect(gated?.props.visibility?.when).toEqual({ show: showCondition });

    const read = engine.render(
      new ConditionModel({
        notify: false,
        notifyMessage: "off",
        hiddenOnCreate: "x",
        inverted: "y",
      }),
      { operation: OperationKeys.READ }
    );
    const visible = childByName(read, "hiddenOnCreate");
    expect(visible?.props.visibility?.hidden).toBe(false);
    expect(visible?.props.visibility?.when).toEqual({ show: showCondition });
  });

  it("combines with includeHidden without changing the condition declaration", () => {
    const def = engine.render(
      new ConditionModel({
        notify: true,
        notifyMessage: "on",
        hiddenOnCreate: "x",
        inverted: "y",
      }),
      { operation: OperationKeys.CREATE, includeHidden: true }
    );
    expect(def.props.includeHidden).toBe(true);
    const gated = childByName(def, "hiddenOnCreate");
    expect(gated?.props.visibility?.hidden).toBe(true);
    expect(gated?.props.visibility?.when).toEqual({ show: showCondition });
    expect(gated?.props.includeHidden).toBe(true);
  });

  it("exposes conditions on a @uichild property definition", () => {
    const def = engine.render(
      new ConditionParentModel({
        notify: true,
        child: new ConditionChildModel({ name: "nested" }),
      }),
      { operation: OperationKeys.READ }
    );
    const child = def.children?.find(
      (entry) => entry.tag === "condition-child-component"
    );
    expect(child).toBeDefined();
    expect(child?.props.visibility?.hidden).toBe(false);
    expect(child?.props.visibility?.when).toEqual({ show: showCondition });
  });

  it("throws when a conditioned property has no UI definition", () => {
    expect(() =>
      engine.render(new NoElementModel({ gated: "x" }), {
        operation: OperationKeys.READ,
      })
    ).toThrow(/No @uielement or @uichild found/);
  });

  it("rejects invalid condition shapes at decoration time", () => {
    expect(() => showWhen({})).toThrow(/equals, notEquals or predicate/);
    expect(() => showWhen({ equals: true })).toThrow(
      /requires a controlling field/
    );
    expect(() => hiddenWhen({ field: "notify", notEquals: 1 } as never)).not.toThrow();
    expect(() =>
      showWhen({ field: "notify", predicate: "nope" as never })
    ).toThrow(/predicate must be a function/);
    expect(() => hiddenWhen(null as never)).toThrow(/requires a condition object/);
  });
});
