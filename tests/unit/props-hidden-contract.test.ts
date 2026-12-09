/**
 * @module ui-decorators/tests/unit/props-hidden-contract
 * @summary Output contract: `props.visibility.hidden` is the only
 * visibility key the engine emits.
 *
 * Output contract:
 *
 * - authored `hidden` (`boolean | CrudOperationKeys[] | string | mapper`) is an
 *   input; the engine resolves it once and strips it from engine output;
 * - the deprecated `props.hideSatisfied` / `FieldDefinition.hideSatisfied`
 *   mirror is gone;
 * - every root and child definition carries a boolean
 *   `props.visibility.hidden`.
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

const CONTEXTS = [
  { operation: OperationKeys.CREATE, namespace: "tenant:alpha" },
  { operation: OperationKeys.CREATE, namespace: "tenant:beta" },
  { operation: OperationKeys.READ, namespace: "tenant:alpha" },
  { operation: OperationKeys.READ, namespace: "tenant:beta" },
  { operation: OperationKeys.UPDATE, namespace: "tenant:alpha" },
  { operation: OperationKeys.DELETE, namespace: "tenant:beta" },
];

describe("visibility output", () => {
  it("never emits authored hidden or the deprecated hideSatisfied mirror", () => {
    for (const context of CONTEXTS) {
      const def = engine.render(contractInstance(), context);

      expect(def.props.hidden).toBeUndefined();
      expect(def.props.hideSatisfied).toBeUndefined();
      expect(def.hideSatisfied).toBeUndefined();

      for (const child of def.children || []) {
        expect(child.props.hidden).toBeUndefined();
        expect(child.props.hideSatisfied).toBeUndefined();
        expect(child.hideSatisfied).toBeUndefined();
      }
    }
  });

  it("resolves decorators into visibility.hidden only", () => {
    const create = engine.render(contractInstance(), {
      operation: OperationKeys.CREATE,
      namespace: "tenant:alpha",
    });
    expect(visibilityOf(childByName(create, "hiddenOnCreate")!).hidden).toBe(
      true
    );
    expect(visibilityOf(childByName(create, "alwaysHidden")!).hidden).toBe(
      true
    );
    expect(visibilityOf(childByName(create, "plain")!).hidden).toBe(false);

    const beta = engine.render(contractInstance(), {
      operation: OperationKeys.READ,
      namespace: "tenant:beta",
    });
    expect(visibilityOf(childByName(beta, "hiddenForBeta")!).hidden).toBe(true);
    expect(visibilityOf(childByName(beta, "hiddenOnCreate")!).hidden).toBe(
      false
    );

    const alpha = engine.render(contractInstance(), {
      operation: OperationKeys.READ,
      namespace: "tenant:alpha",
    });
    expect(visibilityOf(childByName(alpha, "hiddenForBeta")!).hidden).toBe(
      false
    );
  });

  it("gives every root and child definition a boolean visibility.hidden that consumers can read", () => {
    for (const context of CONTEXTS) {
      const def = engine.render(contractInstance(), context);

      expect(typeof visibilityOf(def).hidden).toBe("boolean");
      expect(consumerIsHidden(def)).toBe(
        def.props.visibility?.hidden === true
      );

      for (const child of def.children || []) {
        expect(typeof child.props.visibility?.hidden).toBe("boolean");
        expect(consumerIsHidden(child)).toBe(
          child.props.visibility?.hidden === true
        );
      }
    }
  });
});
