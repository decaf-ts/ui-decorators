/**
 * @module ui-decorators/tests/unit/ui-visibility-authored-hidden
 * @summary Contract-v2 regression coverage for authored `props.hidden` values
 * and one-shot mapper resolution.
 *
 * Contract v2 treats `props.hidden` as authored metadata only: the engine
 * resolves it once into `props.visibility.hidden` and must leave the authored
 * value untouched. This is the regression guard against 47e6ccb, where the
 * engine overwrote an authored operation array with `true`.
 *
 * The invocation-count suite proves an authored mapper is evaluated exactly
 * once per render pass; repeated `visibility.hidden` reads must not re-invoke
 * it (and a throwing mapper resolves to hidden without a consumer retry).
 */
import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  hideOn,
  RenderingEngine,
  uielement,
  uimodel,
} from "../../src";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";

class AuthoredHiddenEngine extends RenderingEngine<void> {
  constructor() {
    super("ui-visibility-authored-hidden");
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

const engine = new AuthoredHiddenEngine();

const AUTHORED_OPERATIONS = [
  OperationKeys.CREATE,
  OperationKeys.UPDATE,
];

const authoredMapper = (context: { operation?: string }): boolean =>
  context.operation === OperationKeys.READ;

@uimodel("decaf-crud-form")
@model()
class AuthoredHiddenModel extends Model {
  @uielement("input", { hidden: AUTHORED_OPERATIONS })
  arrayHidden!: string;

  @uielement("input", { hidden: "read" })
  stringHidden!: string;

  @uielement("input", { hidden: true })
  booleanHidden!: string;

  @uielement("input", { hidden: false })
  booleanVisible!: string;

  @uielement("input", { hidden: authoredMapper })
  functionHidden!: string;

  @uielement("input")
  @hideOn(OperationKeys.CREATE)
  hideOnCreate!: string;

  constructor(arg?: ModelArg<AuthoredHiddenModel>) {
    super(arg);
  }
}

function renderAuthored(
  operation: string
): FieldDefinition<void> {
  return engine.render(
    new AuthoredHiddenModel({
      arrayHidden: "a",
      stringHidden: "b",
      booleanHidden: "c",
      booleanVisible: "d",
      functionHidden: "e",
      hideOnCreate: "f",
    }),
    { operation }
  );
}

function child(
  def: FieldDefinition<void>,
  name: string
): FieldDefinition<void> {
  const found = def.children?.find((entry) => entry.props.name === name);
  if (!found) throw new Error(`Field "${name}" was not rendered`);
  return found;
}

describe("contract v2 authored props.hidden preservation", () => {
  it("preserves an authored operation array verbatim and never coerce it to true", () => {
    const create = renderAuthored(OperationKeys.CREATE);
    const arrayHidden = child(create, "arrayHidden");
    expect(arrayHidden.props.hidden).toEqual(AUTHORED_OPERATIONS);
    expect(Array.isArray(arrayHidden.props.hidden)).toBe(true);
    expect(arrayHidden.props.hidden).not.toBe(true);
    expect(arrayHidden.props.visibility?.hidden).toBe(true);

    const read = renderAuthored(OperationKeys.READ);
    const visibleOnRead = child(read, "arrayHidden");
    expect(visibleOnRead.props.hidden).toEqual(AUTHORED_OPERATIONS);
    expect(visibleOnRead.props.visibility?.hidden).toBe(false);
  });

  it("preserves an authored operation string verbatim", () => {
    const read = renderAuthored(OperationKeys.READ);
    const stringHidden = child(read, "stringHidden");
    expect(stringHidden.props.hidden).toBe("read");
    expect(stringHidden.props.visibility?.hidden).toBe(true);

    const create = renderAuthored(OperationKeys.CREATE);
    const visibleOnCreate = child(create, "stringHidden");
    expect(visibleOnCreate.props.hidden).toBe("read");
    expect(visibleOnCreate.props.visibility?.hidden).toBe(false);
  });

  it("preserves authored booleans verbatim", () => {
    const read = renderAuthored(OperationKeys.READ);

    const booleanHidden = child(read, "booleanHidden");
    expect(booleanHidden.props.hidden).toBe(true);
    expect(booleanHidden.props.visibility?.hidden).toBe(true);

    const booleanVisible = child(read, "booleanVisible");
    expect(booleanVisible.props.hidden).toBe(false);
    expect(booleanVisible.props.visibility?.hidden).toBe(false);
  });

  it("preserves authored mapper function identity", () => {
    const read = renderAuthored(OperationKeys.READ);
    const functionHidden = child(read, "functionHidden");
    expect(functionHidden.props.hidden).toBe(authoredMapper);
    expect(functionHidden.props.visibility?.hidden).toBe(true);

    const create = renderAuthored(OperationKeys.CREATE);
    const visibleOnCreate = child(create, "functionHidden");
    expect(visibleOnCreate.props.hidden).toBe(authoredMapper);
    expect(visibleOnCreate.props.visibility?.hidden).toBe(false);
  });

  it("keeps a hideOn operations array authored and resolved, not overwritten to true", () => {
    const create = renderAuthored(OperationKeys.CREATE);
    const hideOnCreate = child(create, "hideOnCreate");
    expect(hideOnCreate.props.hidden).toEqual([OperationKeys.CREATE]);
    expect(hideOnCreate.props.hidden).not.toBe(true);
    expect(hideOnCreate.props.visibility?.hidden).toBe(true);
    expect(hideOnCreate.props.hideSatisfied).toBe(false);

    const read = renderAuthored(OperationKeys.READ);
    const visibleOnRead = child(read, "hideOnCreate");
    expect(visibleOnRead.props.hidden).toEqual([OperationKeys.CREATE]);
    expect(visibleOnRead.props.visibility?.hidden).toBe(false);
    expect(visibleOnRead.props.hideSatisfied).toBe(true);
  });
});

describe("contract v2 one-shot mapper resolution", () => {
  it("invokes an authored hidden mapper once per render and never on repeated reads", () => {
    let calls = 0;
    const countingMapper = (context: { operation?: string }): boolean => {
      calls += 1;
      return context.operation === OperationKeys.READ;
    };

    @uimodel("decaf-crud-form")
    @model()
    class CountingMapperModel extends Model {
      @uielement("input", { hidden: countingMapper })
      field!: string;

      constructor(arg?: ModelArg<CountingMapperModel>) {
        super(arg);
      }
    }

    const def = engine.render(new CountingMapperModel({ field: "x" }), {
      operation: OperationKeys.READ,
    });
    const field = child(def, "field");

    expect(calls).toBe(1);
    expect(field.props.hidden).toBe(countingMapper);
    expect(field.props.visibility?.hidden).toBe(true);

    for (let i = 0; i < 10; i += 1) {
      expect(field.props.visibility?.hidden).toBe(true);
    }
    expect(calls).toBe(1);
  });

  it("resolves a throwing authored mapper to hidden exactly once", () => {
    let calls = 0;
    const throwingMapper = (): boolean => {
      calls += 1;
      throw new Error("mapper failed");
    };

    @uimodel("decaf-crud-form")
    @model()
    class ThrowingMapperModel extends Model {
      @uielement("input", { hidden: throwingMapper })
      field!: string;

      constructor(arg?: ModelArg<ThrowingMapperModel>) {
        super(arg);
      }
    }

    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const def = engine.render(new ThrowingMapperModel({ field: "x" }), {
        operation: OperationKeys.READ,
      });
      const field = child(def, "field");
      expect(field.props.hidden).toBe(throwingMapper);
      expect(field.props.visibility?.hidden).toBe(true);
      expect(calls).toBe(1);
    } finally {
      warn.mockRestore();
    }
  });
});
