/**
 * @module ui-decorators/tests/unit/props-hidden-contract
 * @summary Regression coverage for the SAA-3032 §B canonical `props.hidden`
 * contract (Variant A).
 *
 * The visibility engine used to overwrite an operations array authored by
 * `@hidden`/`@hideOn` with a bare `true` whenever the current context hid the
 * field, silently changing the public shape of `props.hidden`. The canonical
 * contract is:
 *
 * - `props.hidden` keeps the legacy declarative shape authored by the model
 *   (`CrudOperationKeys[]` for `@hidden`/`@hideOn`, a boolean for gates without
 *   an operations array, or whatever the mapper supplied). The engine must not
 *   coerce an operations array into a boolean.
 * - `props.hideSatisfied` (mirrored on `FieldDefinition.hideSatisfied`) is the
 *   authoritative resolved decision: `false` means hidden for this render.
 *
 * The last suite mirrors `for-angular`'s
 * `src/lib/components/layout/layout.component.ts#isHidden` union guard
 * (SAA-3032 §A) and proves the definitions produced here agree with it for
 * every render context, so the two packages cannot drift apart unnoticed.
 */
import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  hideFor,
  hideOn,
  hidden,
  RenderingEngine,
  uielement,
  uimodel,
} from "../../src";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";

class ContractTestEngine extends RenderingEngine<void> {
  constructor() {
    super("props-hidden-contract-test");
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

const engine = new ContractTestEngine();

const ALL_OPERATIONS = [
  OperationKeys.CREATE,
  OperationKeys.READ,
  OperationKeys.UPDATE,
  OperationKeys.DELETE,
];

/**
 * Byte-for-byte mirror of `for-angular` `LayoutComponent.isHidden`.
 * Kept in sync manually; SAA-3034 owns the production copy and its regression
 * suite. If this guard changes, this mirror and its agreement suite must too.
 */
function forAngularIsHidden(
  child: { props?: Record<string, any> },
  operation: string | undefined
): boolean {
  const hidden = child?.props?.["hidden"];
  if (hidden === true) return true;
  if (!hidden) return false;
  if (Array.isArray(hidden)) return hidden.includes(operation as string);
  if (typeof hidden === "string") return hidden === operation;
  if (typeof hidden === "function") {
    try {
      return Boolean(hidden(operation));
    } catch {
      return false;
    }
  }
  return false;
}

@uimodel("decaf-crud-form")
@model()
class ContractModel extends Model {
  @uielement("input")
  @hideOn(OperationKeys.CREATE)
  hiddenOnCreate!: string;

  @uielement("input")
  @hideFor("tenant:beta")
  hiddenForBeta!: string;

  @uielement("input")
  @hidden()
  alwaysHidden!: string;

  @uielement("input")
  plain!: string;

  constructor(arg?: ModelArg<ContractModel>) {
    super(arg);
  }
}

function childByName(
  def: FieldDefinition<void>,
  name: string
): FieldDefinition<void> | undefined {
  return def.children?.find((child) => child.props.name === name);
}

describe("canonical props.hidden contract (Variant A)", () => {
  it("preserves legacy operations arrays instead of coercing them to a boolean", () => {
    const def = engine.render(
      new ContractModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        alwaysHidden: "c",
        plain: "d",
      }),
      { operation: OperationKeys.CREATE, namespace: "tenant:alpha" }
    );

    const hiddenOnCreate = childByName(def, "hiddenOnCreate");
    expect(hiddenOnCreate?.props.hidden).toEqual([OperationKeys.CREATE]);
    expect(hiddenOnCreate?.props.hidden).not.toBe(true);

    const alwaysHidden = childByName(def, "alwaysHidden");
    expect(alwaysHidden?.props.hidden).toEqual(ALL_OPERATIONS);
    expect(alwaysHidden?.props.hidden).not.toBe(true);
  });

  it("exposes the resolved decision separately on props and the definition", () => {
    const def = engine.render(
      new ContractModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        alwaysHidden: "c",
        plain: "d",
      }),
      { operation: OperationKeys.CREATE, namespace: "tenant:beta" }
    );

    for (const name of [
      "hiddenOnCreate",
      "hiddenForBeta",
      "alwaysHidden",
    ]) {
      const field = childByName(def, name);
      expect(field?.props.hideSatisfied).toBe(false);
      expect(field?.hideSatisfied).toBe(false);
    }

    const plain = childByName(def, "plain");
    // Absent or `true` both mean visible; only an explicit `false` hides.
    expect(plain?.props.hideSatisfied).not.toBe(false);
    expect(plain?.hideSatisfied).not.toBe(false);
    expect(plain?.props.hidden).toBeUndefined();
  });

  it("keeps a boolean hidden marker for gates without an operations array", () => {
    const def = engine.render(
      new ContractModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        alwaysHidden: "c",
        plain: "d",
      }),
      { operation: OperationKeys.READ, namespace: "tenant:beta" }
    );

    const hiddenForBeta = childByName(def, "hiddenForBeta");
    expect(hiddenForBeta?.props.hideSatisfied).toBe(false);
    expect(hiddenForBeta?.props.hidden).toBe(true);

    const visibleOnRead = engine.render(
      new ContractModel({
        hiddenOnCreate: "a",
        hiddenForBeta: "b",
        alwaysHidden: "c",
        plain: "d",
      }),
      { operation: OperationKeys.READ, namespace: "tenant:alpha" }
    );
    const visibleForAlpha = childByName(visibleOnRead, "hiddenForBeta");
    expect(visibleForAlpha?.props.hideSatisfied).not.toBe(false);
    expect(visibleForAlpha?.props.hidden).toBeUndefined();
  });

  it("agrees with for-angular LayoutComponent.isHidden for every context", () => {
    const contexts = [
      { operation: OperationKeys.CREATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.CREATE, namespace: "tenant:beta" },
      { operation: OperationKeys.READ, namespace: "tenant:alpha" },
      { operation: OperationKeys.READ, namespace: "tenant:beta" },
      { operation: OperationKeys.UPDATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.DELETE, namespace: "tenant:beta" },
    ];

    for (const context of contexts) {
      const def = engine.render(
        new ContractModel({
          hiddenOnCreate: "a",
          hiddenForBeta: "b",
          alwaysHidden: "c",
          plain: "d",
        }),
        context
      );

      for (const child of def.children || []) {
        const resolvedHidden = child.props.hideSatisfied === false;
        expect(forAngularIsHidden(child, context.operation)).toBe(
          resolvedHidden
        );
      }

      const classHidden = def.props.hideSatisfied === false;
      expect(forAngularIsHidden(def, context.operation)).toBe(classHidden);
    }
  });

  it("keeps the mirrored union guard total for every incoming shape", () => {
    const field = (hiddenValue: unknown) => ({
      props: { hidden: hiddenValue },
    });

    expect(forAngularIsHidden(field(true), OperationKeys.CREATE)).toBe(true);
    expect(forAngularIsHidden(field(false), OperationKeys.CREATE)).toBe(false);
    expect(forAngularIsHidden(field(undefined), OperationKeys.CREATE)).toBe(
      false
    );
    expect(forAngularIsHidden(field(null), OperationKeys.CREATE)).toBe(false);
    expect(
      forAngularIsHidden(field([OperationKeys.CREATE]), OperationKeys.CREATE)
    ).toBe(true);
    expect(
      forAngularIsHidden(field([OperationKeys.CREATE]), OperationKeys.READ)
    ).toBe(false);
    expect(forAngularIsHidden(field(OperationKeys.CREATE), OperationKeys.CREATE)).toBe(
      true
    );
    expect(
      forAngularIsHidden(field((op: string) => op === OperationKeys.READ), OperationKeys.READ)
    ).toBe(true);
    expect(
      forAngularIsHidden(
        field(() => {
          throw new Error("mapper failed");
        }),
        OperationKeys.READ
      )
    ).toBe(false);
  });
});
