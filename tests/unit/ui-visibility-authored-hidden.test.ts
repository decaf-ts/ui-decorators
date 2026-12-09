/**
 * @module ui-decorators/tests/unit/ui-visibility-authored-hidden
 * @summary Coverage for authored `hidden` input and one-shot
 * mapper resolution.
 *
 * The engine treats `props.hidden` as an authored input only: the engine
 * resolves it once into `props.visibility.hidden` and strips it from engine
 * output. No definition or props object exposes `hidden` or `hideSatisfied`
 * after a render.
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

describe("authored hidden input", () => {
  it("resolves an authored operation array and strips it from output", () => {
    const create = renderAuthored(OperationKeys.CREATE);
    const arrayHidden = child(create, "arrayHidden");
    expect(arrayHidden.props.hidden).toBeUndefined();
    expect(arrayHidden.props.visibility?.hidden).toBe(true);

    const read = renderAuthored(OperationKeys.READ);
    const visibleOnRead = child(read, "arrayHidden");
    expect(visibleOnRead.props.hidden).toBeUndefined();
    expect(visibleOnRead.props.visibility?.hidden).toBe(false);
  });

  it("resolves an authored operation string and strips it from output", () => {
    const read = renderAuthored(OperationKeys.READ);
    const stringHidden = child(read, "stringHidden");
    expect(stringHidden.props.hidden).toBeUndefined();
    expect(stringHidden.props.visibility?.hidden).toBe(true);

    const create = renderAuthored(OperationKeys.CREATE);
    const visibleOnCreate = child(create, "stringHidden");
    expect(visibleOnCreate.props.hidden).toBeUndefined();
    expect(visibleOnCreate.props.visibility?.hidden).toBe(false);
  });

  it("resolves authored booleans and strips them from output", () => {
    const read = renderAuthored(OperationKeys.READ);

    const booleanHidden = child(read, "booleanHidden");
    expect(booleanHidden.props.hidden).toBeUndefined();
    expect(booleanHidden.props.visibility?.hidden).toBe(true);

    const booleanVisible = child(read, "booleanVisible");
    expect(booleanVisible.props.hidden).toBeUndefined();
    expect(booleanVisible.props.visibility?.hidden).toBe(false);
  });

  it("resolves an authored mapper and strips it from output", () => {
    const read = renderAuthored(OperationKeys.READ);
    const functionHidden = child(read, "functionHidden");
    expect(functionHidden.props.hidden).toBeUndefined();
    expect(functionHidden.props.visibility?.hidden).toBe(true);

    const create = renderAuthored(OperationKeys.CREATE);
    const visibleOnCreate = child(create, "functionHidden");
    expect(visibleOnCreate.props.hidden).toBeUndefined();
    expect(visibleOnCreate.props.visibility?.hidden).toBe(false);
  });

  it("resolves a decorator-authored hideOn and emits no authored metadata", () => {
    const create = renderAuthored(OperationKeys.CREATE);
    const hideOnCreate = child(create, "hideOnCreate");
    expect(hideOnCreate.props.hidden).toBeUndefined();
    expect(hideOnCreate.props.visibility?.hidden).toBe(true);

    const read = renderAuthored(OperationKeys.READ);
    const visibleOnRead = child(read, "hideOnCreate");
    expect(visibleOnRead.props.hidden).toBeUndefined();
    expect(visibleOnRead.props.visibility?.hidden).toBe(false);
  });
});

describe("one-shot mapper resolution", () => {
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
    expect(field.props.hidden).toBeUndefined();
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
      expect(field.props.hidden).toBeUndefined();
      expect(field.props.visibility?.hidden).toBe(true);
      expect(calls).toBe(1);
    } finally {
      warn.mockRestore();
    }
  });
});
