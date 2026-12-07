/**
 * @module ui-decorators/tests/unit/props-hidden-contract
 * @summary Regression coverage for the SAA-3060 / DECAF-895 contract v2
 * UI visibility decision.
 *
 * Contract v2 replaces the ambiguous `props.hidden` union on the consumer path
 * with one authoritative boolean at `props.visibility.hidden`, resolved once by
 * the rendering engine. The rules proved here:
 *
 * - `props.hidden` keeps the legacy declarative shape authored by the model
 *   (`CrudOperationKeys[]` for `@hidden`/`@hideOn`, a boolean, a string, or a
 *   mapper function). The engine never writes a resolved boolean into it
 *   (regression against 47e6ccb), and never coerces an array into a boolean.
 * - `props.visibility.hidden` is the single decision a UI consumer may read.
 *   It is always a boolean on engine output, roots and children alike.
 * - `props.hideSatisfied` (mirrored on `FieldDefinition.hideSatisfied`) is only
 *   a deprecated mirror: it must always equal `!visibility.hidden`.
 *
 * The last suite proves a contract-v2 consumer (`visibility.hidden === true`)
 * agrees with the engine for every render context, so `ui-decorators` and
 * `for-angular` cannot drift apart unnoticed.
 */
import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  hideFor,
  hideOn,
  hidden,
  RenderingEngine,
  UIVisibilityProps,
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
 * Contract-v2 consumer: the only supported visibility read is the resolved
 * boolean at `props.visibility.hidden`.
 */
function consumerIsHidden(child: {
  props?: { visibility?: UIVisibilityProps };
}): boolean {
  return child?.props?.visibility?.hidden === true;
}

function visibilityOf(def: FieldDefinition<void>): UIVisibilityProps {
  const visibility = def.props.visibility;
  expect(visibility).toBeDefined();
  expect(typeof visibility?.hidden).toBe("boolean");
  return visibility as UIVisibilityProps;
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

function contractInstance(): ContractModel {
  return new ContractModel({
    hiddenOnCreate: "a",
    hiddenForBeta: "b",
    alwaysHidden: "c",
    plain: "d",
  });
}

describe("contract v2 props.visibility contract", () => {
  it("preserves authored operations arrays verbatim instead of coercing them to a boolean", () => {
    const def = engine.render(contractInstance(), {
      operation: OperationKeys.CREATE,
      namespace: "tenant:alpha",
    });

    const hiddenOnCreate = childByName(def, "hiddenOnCreate");
    expect(hiddenOnCreate?.props.hidden).toEqual([OperationKeys.CREATE]);
    expect(hiddenOnCreate?.props.hidden).not.toBe(true);
    expect(visibilityOf(hiddenOnCreate as FieldDefinition<void>).hidden).toBe(
      true
    );

    const alwaysHidden = childByName(def, "alwaysHidden");
    expect(alwaysHidden?.props.hidden).toEqual(ALL_OPERATIONS);
    expect(alwaysHidden?.props.hidden).not.toBe(true);
    expect(visibilityOf(alwaysHidden as FieldDefinition<void>).hidden).toBe(
      true
    );
  });

  it("exposes the resolved decision only on props.visibility and mirrors it on hideSatisfied", () => {
    const def = engine.render(contractInstance(), {
      operation: OperationKeys.CREATE,
      namespace: "tenant:beta",
    });

    for (const name of ["hiddenOnCreate", "hiddenForBeta", "alwaysHidden"]) {
      const field = childByName(def, name) as FieldDefinition<void>;
      const visibility = visibilityOf(field);
      expect(visibility.hidden).toBe(true);
      // Deprecated mirror only: it must agree with the canonical decision.
      expect(field.props.hideSatisfied).toBe(!visibility.hidden);
      expect(field.hideSatisfied).toBe(!visibility.hidden);
    }

    const plain = childByName(def, "plain") as FieldDefinition<void>;
    const plainVisibility = visibilityOf(plain);
    expect(plainVisibility.hidden).toBe(false);
    expect(plain.props.hideSatisfied).toBe(true);
    expect(plain.hideSatisfied).toBe(true);
    // Nothing was authored for `plain`, so the engine adds no authored marker.
    expect(plain.props.hidden).toBeUndefined();
  });

  it("keeps hideFor fields present with an authored-verbatim (undefined) hidden and a resolved hidden boolean", () => {
    const beta = engine.render(contractInstance(), {
      operation: OperationKeys.READ,
      namespace: "tenant:beta",
    });
    const hiddenForBeta = childByName(beta, "hiddenForBeta") as FieldDefinition<
      void
    >;
    expect(visibilityOf(hiddenForBeta).hidden).toBe(true);
    // hideFor authors a HIDE_FOR gate, not an authored `hidden` value.
    expect(hiddenForBeta.props.hidden).toBeUndefined();

    const alpha = engine.render(contractInstance(), {
      operation: OperationKeys.READ,
      namespace: "tenant:alpha",
    });
    const visibleForAlpha = childByName(
      alpha,
      "hiddenForBeta"
    ) as FieldDefinition<void>;
    expect(visibilityOf(visibleForAlpha).hidden).toBe(false);
    expect(visibleForAlpha.props.hidden).toBeUndefined();
  });

  it("gives every root and child definition a boolean visibility.hidden", () => {
    const contexts = [
      { operation: OperationKeys.CREATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.CREATE, namespace: "tenant:beta" },
      { operation: OperationKeys.READ, namespace: "tenant:alpha" },
      { operation: OperationKeys.READ, namespace: "tenant:beta" },
      { operation: OperationKeys.UPDATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.DELETE, namespace: "tenant:beta" },
    ];

    for (const context of contexts) {
      const def = engine.render(contractInstance(), context);
      const rootVisibility = visibilityOf(def);
      expect(rootVisibility.hidden).toBe(false);
      expect(def.hideSatisfied).toBe(!rootVisibility.hidden);
      for (const child of def.children || []) {
        const visibility = visibilityOf(child);
        expect(typeof visibility.hidden).toBe("boolean");
        expect(child.props.hideSatisfied).toBe(!visibility.hidden);
        expect(child.hideSatisfied).toBe(!visibility.hidden);
      }
    }
  });

  it("agrees with a contract-v2 consumer for every context", () => {
    const contexts = [
      { operation: OperationKeys.CREATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.CREATE, namespace: "tenant:beta" },
      { operation: OperationKeys.READ, namespace: "tenant:alpha" },
      { operation: OperationKeys.READ, namespace: "tenant:beta" },
      { operation: OperationKeys.UPDATE, namespace: "tenant:alpha" },
      { operation: OperationKeys.DELETE, namespace: "tenant:beta" },
    ];

    for (const context of contexts) {
      const def = engine.render(contractInstance(), context);

      for (const child of def.children || []) {
        expect(consumerIsHidden(child)).toBe(
          child.props.visibility?.hidden === true
        );
        expect(consumerIsHidden(child)).toBe(
          child.props.hideSatisfied === false
        );
      }

      expect(consumerIsHidden(def)).toBe(def.props.visibility?.hidden === true);
      expect(consumerIsHidden(def)).toBe(def.props.hideSatisfied === false);
    }
  });
});
