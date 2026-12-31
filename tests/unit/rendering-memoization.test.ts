import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  getUIAttributeKey,
  hideFor,
  hideOn,
  RenderingEngine,
  RenderingError,
  renderIf,
  showFor,
  UIKeys,
  uichild,
  uielement,
  uihandlers,
  uilistmodel,
  uilistprop,
  uimodel,
  uiorder,
  UIVisibilityContext,
  UIVisibilityResolution,
  visibleIf,
} from "../../src";
import {
  date,
  innerValidationDecorator,
  minlength,
  model,
  Model,
  ModelArg,
  required,
  type,
  validator,
  Validator,
  ValidatorOptions,
} from "@decaf-ts/decorator-validation";
import { id, OperationKeys } from "@decaf-ts/db-decorators";
import { apply, Metadata } from "@decaf-ts/decoration";

const CUSTOM_VALIDATION_KEY = "uiMemoCustom";
const CUSTOM_VALIDATION_MESSAGE = "Custom validation message";

@validator(CUSTOM_VALIDATION_KEY)
class UiMemoCustomValidator extends Validator {
  constructor(message: string = CUSTOM_VALIDATION_MESSAGE) {
    super(message, "string");
  }

  hasErrors(
    value: string,
    options?: ValidatorOptions
  ): string | undefined {
    if (value === undefined) return;
    const { message } = options || {};
    return String(value).startsWith("OK")
      ? undefined
      : this.getMessage(message || this.message);
  }
}

void UiMemoCustomValidator;

const uiMemoCustom = (message: string = CUSTOM_VALIDATION_MESSAGE) =>
  apply(
    innerValidationDecorator(uiMemoCustom, CUSTOM_VALIDATION_KEY, {
      message,
      async: false,
    }),
    type([String])
  );

let nextFlavour = 0;

class MemoTestEngine extends RenderingEngine<void> {
  constructor() {
    super(`memoization-test-${nextFlavour++}`);
  }

  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {}
  ): FieldDefinition<void> {
    return this.toFieldDefinition(model, globalProps);
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }
}

@uimodel("memo-form", { formProp: "base" })
@uihandlers({ submit: () => "decorated" })
@model()
class MemoModel extends Model {
  @id()
  @uielement("memo-field", { label: "ID" })
  @uiorder(0)
  id!: number;

  @required()
  @minlength(2)
  @uielement("memo-field", { label: "Name", placeholder: "name" })
  @hideOn(OperationKeys.DELETE)
  name!: string;

  @uielement("memo-field", { label: "Flag" })
  flag!: boolean;

  constructor(arg?: ModelArg<MemoModel>) {
    super(arg);
  }
}

@uimodel("memo-leaf-form", { leafClassProp: "leaf" })
@model()
class MemoLeaf extends Model {
  @id()
  @uielement("memo-field", { label: "Leaf ID" })
  @uiorder(0)
  id!: number;

  @required()
  @uielement("memo-field", { label: "Leaf Name" })
  @uiorder(1)
  name!: string;

  constructor(arg?: ModelArg<MemoLeaf>) {
    super(arg);
  }
}

@uimodel("memo-nested-form")
@model()
class MemoNested extends Model {
  @uichild(MemoLeaf.name, "memo-leaf-fieldset", { nested: true })
  leaf!: MemoLeaf;

  constructor(arg?: ModelArg<MemoNested>) {
    super(arg);
  }
}

@uimodel("memo-child-root")
@uihandlers({ submit: () => "root" })
@model()
class MemoChildRoot extends Model {
  @id()
  @uielement("memo-field", { label: "Root ID" })
  @uiorder(0)
  id!: number;

  @uichild(MemoLeaf.name, "memo-leaf-fieldset", { borders: false })
  child!: MemoLeaf;

  @uichild(MemoNested.name, "memo-nested-fieldset", { depth: 2 })
  @uiorder(2)
  nested!: MemoNested;

  constructor(arg?: ModelArg<MemoChildRoot>) {
    super(arg);
  }
}

@uimodel("memo-secret-form")
@showFor("tenant:secret")
@model()
class MemoSecretChild extends Model {
  @uielement("memo-field", { label: "Secret" })
  secret!: string;

  constructor(arg?: ModelArg<MemoSecretChild>) {
    super(arg);
  }
}

@uimodel("memo-hidden-child-form")
@hideFor("tenant:blocked")
@model()
class MemoHiddenChild extends Model {
  @uielement("memo-field", { label: "Hidden" })
  hiddenField!: string;

  constructor(arg?: ModelArg<MemoHiddenChild>) {
    super(arg);
  }
}

@uimodel("memo-with-secret")
@model()
class MemoSecretRoot extends Model {
  @uielement("memo-field", { label: "Public" })
  publicField!: string;

  @uichild(MemoSecretChild.name, "memo-secret-fieldset")
  @uiorder(1)
  secretChild!: MemoSecretChild;

  @uichild(MemoHiddenChild.name, "memo-hidden-fieldset")
  @uiorder(2)
  hiddenChild!: MemoHiddenChild;

  constructor(arg?: ModelArg<MemoSecretRoot>) {
    super(arg);
  }
}

@uimodel("memo-list-form")
@uilistmodel("memo-list-item", { icon: "cafe" })
@model()
class MemoListModel extends Model {
  @uielement("memo-field", { label: "Title" })
  @uilistprop("title")
  name!: string;

  @uielement("memo-field", { label: "Description" })
  @uilistprop("description")
  description!: string;

  constructor(arg?: ModelArg<MemoListModel>) {
    super(arg);
  }
}

function child(
  def: FieldDefinition<void>,
  name: string
): FieldDefinition<void> {
  const found = def.children?.find((entry) => entry.props?.name === name);
  if (!found) throw new Error(`Field "${name}" was not rendered`);
  return found;
}

function childNames(def: FieldDefinition<void>): string[] | undefined {
  return def.children?.map((entry) => entry.props?.name as string);
}

function childByProp(
  def: FieldDefinition<void>,
  key: string,
  value: string
): FieldDefinition<void> {
  const found = def.children?.find(
    (entry) => (entry.props as Record<string, unknown>)?.[key] === value
  );
  if (!found)
    throw new Error(`Child with ${key}="${value}" was not rendered`);
  return found;
}

describe("rendering definition memoization", () => {
  it("reuses the compiled plan for repeated renders of the same class, operation and globals", () => {
    const engine = new MemoTestEngine();
    const first = engine.render(
      new MemoModel({ id: 1, name: "alpha", flag: true }),
      { operation: OperationKeys.READ }
    );
    const spy = jest.spyOn(Metadata, "get");
    try {
      const second = engine.render(
        new MemoModel({ id: 2, name: "beta", flag: false }),
        { operation: OperationKeys.READ }
      );
      const uiReads = spy.mock.calls.filter(
        ([, key]) =>
          typeof key === "string" &&
          (key === UIKeys.REFLECT ||
            key.startsWith(`${UIKeys.REFLECT}.`))
      );
      expect(uiReads).toHaveLength(0);
      expect(second.tag).toBe(first.tag);
      expect(childNames(second)).toEqual(childNames(first));
      expect(childNames(second)).toEqual(["id", "name", "flag"]);
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps rendererId stable across repeated renders and independent engine instances", () => {
    @uimodel("id-form")
    @model()
    class PkLessModel extends Model {
      @uielement("id-field", { label: "Label" })
      label = "stable";

      constructor(arg?: ModelArg<PkLessModel>) {
        super(arg);
      }
    }

    const engineA = new MemoTestEngine();
    const engineB = new MemoTestEngine();
    const instance = new PkLessModel({ label: "stable" });
    const first = engineA.render(instance, { operation: OperationKeys.READ });
    const second = engineA.render(instance, { operation: OperationKeys.READ });
    const third = engineB.render(instance, { operation: OperationKeys.READ });
    expect(first.rendererId).toMatch(/^PkLessModel-\d+$/);
    expect(second.rendererId).toBe(first.rendererId);
    expect(third.rendererId).toBe(first.rendererId);
  });

  it("clones cached template payloads so consumers cannot mutate the compiled plan", () => {
    const engine = new MemoTestEngine();
    const instance = new MemoModel({ id: 1, name: "alpha", flag: true });
    const first = engine.render(instance, {
      operation: OperationKeys.READ,
      extra: "one",
    });
    const nameField = child(first, "name");
    nameField.props.label = "mutated";
    (nameField.props as Record<string, unknown>).placeholder = "mutated";
    const handlers = first.props.handlers as Record<string, unknown>;
    handlers.submit = "mutated";
    (first.props as Record<string, unknown>).extra = "mutated";

    const second = engine.render(instance, {
      operation: OperationKeys.READ,
      extra: "one",
    });
    const nameFieldAgain = child(second, "name");
    expect(nameFieldAgain.props.label).toBe("Name");
    expect(nameFieldAgain.props.placeholder).toBe("name");
    expect(typeof (second.props.handlers as Record<string, unknown>).submit).toBe(
      "function"
    );
    expect((second.props as Record<string, unknown>).extra).toBe("one");
    expect(second.props.handlers).not.toBe(first.props.handlers);
  });

  it("invalidates the compiled plan when UI metadata changes via Metadata.set", () => {
    @uimodel("mutation-form", { version: 1 })
    @model()
    class MutationModel extends Model {
      @uielement("mutation-field", { label: "Original" })
      title!: string;

      constructor(arg?: ModelArg<MutationModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const instance = new MutationModel({ title: "x" });
    const before = engine.render(instance, { operation: OperationKeys.READ });
    expect(before.tag).toBe("mutation-form");
    expect(child(before, "title").tag).toBe("mutation-field");
    expect(child(before, "title").props.label).toBe("Original");

    const elementKey = getUIAttributeKey("title", UIKeys.ELEMENT);
    const hiddenKey = getUIAttributeKey("title", UIKeys.HIDDEN);
    const modelKey = Metadata.key(UIKeys.REFLECT, UIKeys.UIMODEL);
    const originalElement = Metadata.get(MutationModel, elementKey);
    const originalModel = Metadata.get(MutationModel, modelKey);
    try {
      Metadata.set(MutationModel, elementKey, {
        tag: "mutation-field-v2",
        serialize: false,
        props: { name: "title", label: "Updated" },
      });
      const relabeled = engine.render(instance, {
        operation: OperationKeys.READ,
      });
      expect(child(relabeled, "title").tag).toBe("mutation-field-v2");
      expect(child(relabeled, "title").props.label).toBe("Updated");

      Metadata.set(MutationModel, hiddenKey, [OperationKeys.READ]);
      const hidden = engine.render(instance, {
        operation: OperationKeys.READ,
      });
      expect(child(hidden, "title").props.visibility?.hidden).toBe(true);
      const visibleOnCreate = engine.render(instance, {
        operation: OperationKeys.CREATE,
      });
      expect(
        child(visibleOnCreate, "title").props.visibility?.hidden
      ).toBe(false);

      Metadata.set(MutationModel, hiddenKey, []);
      const unhidden = engine.render(instance, {
        operation: OperationKeys.READ,
      });
      expect(child(unhidden, "title").props.visibility?.hidden).toBe(false);

      Metadata.set(MutationModel, modelKey, {
        tag: "mutation-form-v2",
        props: originalModel.props,
      });
      const retagged = engine.render(instance, {
        operation: OperationKeys.READ,
      });
      expect(retagged.tag).toBe("mutation-form-v2");
    } finally {
      Metadata.set(MutationModel, elementKey, originalElement);
      Metadata.set(MutationModel, hiddenKey, undefined);
      Metadata.set(MutationModel, modelKey, originalModel);
    }
  });

  it("materializes per-instance values, global props and authored hidden mappers per render", () => {
    let mapperResult = false;
    const mapperCalls: string[] = [];

    @uimodel("dynamic-form")
    @model()
    class DynamicModel extends Model {
      @uielement("dynamic-field", { label: "Name" })
      name!: string;

      @uielement("dynamic-field", {
        label: "Gated",
        hidden: (context: { operation?: string }) => {
          mapperCalls.push(String(context.operation));
          return mapperResult;
        },
      })
      gated!: string;

      constructor(arg?: ModelArg<DynamicModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const one = new DynamicModel({ name: "one", gated: "g1" });
    const two = new DynamicModel({ name: "two", gated: "g2" });
    const globals = { operation: OperationKeys.READ, custom: "first" };

    const defOne = engine.render(one, globals);
    expect(child(defOne, "name").props.value).toBe("one");
    expect(child(defOne, "gated").props.value).toBe("g1");
    expect((defOne.props as Record<string, unknown>).custom).toBe("first");
    expect(child(defOne, "gated").props.visibility?.hidden).toBe(false);
    expect(mapperCalls).toEqual([OperationKeys.READ]);

    const defTwo = engine.render(two, globals);
    expect(child(defTwo, "name").props.value).toBe("two");
    expect(child(defTwo, "gated").props.value).toBe("g2");
    expect(child(defTwo, "gated").props.visibility?.hidden).toBe(false);
    expect(mapperCalls).toEqual([OperationKeys.READ, OperationKeys.READ]);

    mapperResult = true;
    const defThree = engine.render(one, globals);
    expect(child(defThree, "gated").props.visibility?.hidden).toBe(true);
    expect(mapperCalls).toEqual([
      OperationKeys.READ,
      OperationKeys.READ,
      OperationKeys.READ,
    ]);

    const defDifferentGlobals = engine.render(one, {
      operation: OperationKeys.READ,
      custom: "second",
    });
    expect((defDifferentGlobals.props as Record<string, unknown>).custom).toBe(
      "second"
    );
  });

  it("re-evaluates operation, namespace and evaluateFlag visibility per render", () => {
    let flag = false;
    const evaluateFlag = (_key: string, defaultValue?: boolean): boolean => {
      void _key;
      void defaultValue;
      return flag;
    };

    @uimodel("gate-form")
    @showFor("tenant:alpha")
    @model()
    class GateModel extends Model {
      @uielement("gate-field", { label: "Field" })
      @renderIf("tenant:alpha")
      field!: string;

      @uielement("gate-field", { label: "Flagged" })
      @visibleIf(
        ({ evaluateFlag: evaluate }: { evaluateFlag?: (key: string, defaultValue?: boolean) => boolean }) =>
          evaluate?.("feature.gate", false) === true,
        { id: "flag-gate" }
      )
      flagged!: string;

      @uielement("gate-field", { label: "Read hidden" })
      @hideOn(OperationKeys.READ)
      readHidden!: string;

      constructor(arg?: ModelArg<GateModel>) {
        super(arg);
      }
    }

    @hideFor("tenant:blocked")
    @uimodel("class-hide-form")
    @model()
    class ClassHideModel extends Model {
      @uielement("class-hide-field", { label: "Name" })
      name!: string;

      constructor(arg?: ModelArg<ClassHideModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const gated = new GateModel({
      field: "f",
      flagged: "fl",
      readHidden: "rh",
    });

    const alpha = engine.render(gated, {
      operation: OperationKeys.READ,
      namespace: "tenant:alpha",
      evaluateFlag,
    });
    expect(alpha.renderSatisfied).toBe(true);
    expect(childNames(alpha)).toEqual(["field", "readHidden"]);
    expect(child(alpha, "readHidden").props.visibility?.hidden).toBe(true);

    flag = true;
    const alphaFlagged = engine.render(gated, {
      operation: OperationKeys.READ,
      namespace: "tenant:alpha",
      evaluateFlag,
    });
    expect(alphaFlagged.renderSatisfied).toBe(true);
    expect(childNames(alphaFlagged)).toEqual([
      "field",
      "flagged",
      "readHidden",
    ]);
    expect(child(alphaFlagged, "flagged").props.visibility?.hidden).toBe(false);

    const beta = engine.render(gated, {
      operation: OperationKeys.READ,
      namespace: "tenant:beta",
      evaluateFlag,
    });
    expect(beta.renderSatisfied).toBe(false);
    expect(beta.children).toBeUndefined();

    const create = engine.render(gated, {
      operation: OperationKeys.CREATE,
      namespace: "tenant:alpha",
      evaluateFlag,
    });
    expect(create.renderSatisfied).toBe(true);
    expect(child(create, "readHidden").props.visibility?.hidden).toBe(false);

    const classHide = new ClassHideModel({ name: "x" });
    const blocked = engine.render(classHide, {
      operation: OperationKeys.READ,
      namespace: "tenant:blocked",
    });
    expect(blocked.renderSatisfied).toBe(true);
    expect(blocked.props.visibility?.hidden).toBe(true);
    const allowed = engine.render(classHide, {
      operation: OperationKeys.READ,
      namespace: "tenant:allowed",
    });
    expect(allowed.renderSatisfied).toBe(true);
    expect(allowed.props.visibility?.hidden).toBe(false);
  });

  it("preserves child recursion and model lookup parity after memoization", () => {
    const engine = new MemoTestEngine();
    const buildSpy = jest.spyOn(Model, "build");
    try {
      const present = engine.render(
        new MemoChildRoot({
          id: 1,
          child: new MemoLeaf({ id: 10, name: "child-name" }),
          nested: new MemoNested({
            leaf: new MemoLeaf({ id: 20, name: "nested-name" }),
          }),
        }),
        { operation: OperationKeys.READ }
      );
      expect(buildSpy).not.toHaveBeenCalled();

      const directChild = childByProp(present, "name", "MemoLeaf");
      expect(directChild.tag).toBe("memo-leaf-fieldset");
      expect(directChild.props.borders).toBe(false);
      expect((directChild.props as Record<string, unknown>).leafClassProp).toBeUndefined();
      expect(directChild.props.childOf).toBe("child");
      const directName = child(directChild, "name");
      expect(directName.props.path).toBe("child.name");
      expect(directName.props.value).toBe("child-name");

      const nestedChild = childByProp(present, "name", "MemoNested");
      expect(nestedChild.tag).toBe("memo-nested-fieldset");
      expect(nestedChild.props.childOf).toBe("nested");
      const nestedLeaf = childByProp(nestedChild, "name", "MemoLeaf");
      expect(nestedLeaf.tag).toBe("memo-leaf-fieldset");
      expect(nestedLeaf.props.childOf).toBe("nested.leaf");
      expect(child(nestedLeaf, "name").props.path).toBe("nested.leaf.name");

      const undefinedChild = engine.render(
        new MemoChildRoot({ id: 2 }),
        { operation: OperationKeys.READ }
      );
      expect(buildSpy).not.toHaveBeenCalled();
      const constructed = childByProp(undefinedChild, "name", "MemoLeaf");
      expect(constructed.tag).toBe("memo-leaf-fieldset");
      expect(constructed.props.childOf).toBe("child");
      expect(constructed.children?.map((entry) => entry.props.name)).toEqual([
        "id",
        "name",
      ]);
      expect(child(constructed, "name").props.path).toBe("child.name");
    } finally {
      buildSpy.mockRestore();
    }
  });

  it("omits render-denied child classes and marks hide-denied children hidden", () => {
    const engine = new MemoTestEngine();
    const root = new MemoSecretRoot({
      publicField: "public",
      secretChild: new MemoSecretChild({ secret: "s" }),
      hiddenChild: new MemoHiddenChild({ hiddenField: "h" }),
    });

    const denied = engine.render(root, { operation: OperationKeys.READ });
    expect(childNames(denied)).toEqual(["publicField", "MemoHiddenChild"]);
    expect(
      childByProp(denied, "name", "MemoHiddenChild").props.visibility?.hidden
    ).toBe(false);

    const blocked = engine.render(root, {
      operation: OperationKeys.READ,
      namespace: "tenant:blocked",
    });
    expect(childNames(blocked)).toEqual(["publicField", "MemoHiddenChild"]);
    expect(
      childByProp(blocked, "name", "MemoHiddenChild").props.visibility?.hidden
    ).toBe(true);

    const allowed = engine.render(root, {
      operation: OperationKeys.READ,
      namespace: "tenant:secret",
    });
    expect(childNames(allowed)).toEqual([
      "publicField",
      "MemoSecretChild",
      "MemoHiddenChild",
    ]);
    const secretChild = childByProp(allowed, "name", "MemoSecretChild");
    expect(secretChild.props.visibility?.hidden).toBe(false);
    expect(
      childByProp(allowed, "name", "MemoHiddenChild").props.visibility?.hidden
    ).toBe(false);
  });

  it("keeps list item mapper parity and clone isolation across renders", () => {
    const engine = new MemoTestEngine();
    const instance = new MemoListModel({
      name: "item",
      description: "desc",
    });
    const first = engine.render(instance, { operation: OperationKeys.READ });
    expect(first.item).toMatchObject({
      tag: "memo-list-item",
      props: {
        icon: "cafe",
        operation: OperationKeys.READ,
        mapper: { title: "name", description: "description" },
      },
    });
    const mapper = (first.item?.props as Record<string, any>).mapper;
    mapper.title = "mutated";
    (first.item?.props as Record<string, any>).icon = "mutated";

    const second = engine.render(instance, { operation: OperationKeys.READ });
    expect(second.item).toMatchObject({
      tag: "memo-list-item",
      props: {
        icon: "cafe",
        mapper: { title: "name", description: "description" },
      },
    });
    expect(child(second, "name").props.value).toBe("item");
    expect(child(second, "description").props.value).toBe("desc");
  });

  it("invalidates the compiled plan when the constructor name drifts", () => {
    @uimodel("rename-form")
    @model()
    class RenameModel extends Model {
      @uielement("rename-field", { label: "Rename" })
      name!: string;

      constructor(arg?: ModelArg<RenameModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const instance = new RenameModel({ name: "x" });
    engine.render(instance, { operation: OperationKeys.READ });
    const spy = jest.spyOn(Metadata, "get");
    const uiReads = () =>
      spy.mock.calls.filter(
        ([, key]) =>
          typeof key === "string" &&
          (key === UIKeys.REFLECT || key.startsWith(`${UIKeys.REFLECT}.`))
      );
    try {
      engine.render(instance, { operation: OperationKeys.READ });
      expect(uiReads()).toHaveLength(0);

      const runtimeConstructor = instance.constructor as typeof RenameModel;
      const originalName = Object.getOwnPropertyDescriptor(
        runtimeConstructor,
        "name"
      );
      Object.defineProperty(runtimeConstructor, "name", {
        value: "RenameModelDrifted",
        configurable: true,
      });
      try {
        expect(runtimeConstructor.name).toBe("RenameModelDrifted");
        expect(() =>
          engine.render(instance, { operation: OperationKeys.READ })
        ).toThrow(RenderingError);
        expect(uiReads().length).toBeGreaterThan(0);
        if (originalName)
          Object.defineProperty(runtimeConstructor, "name", originalName);
        const restored = engine.render(instance, {
          operation: OperationKeys.READ,
        });
        expect(restored.tag).toBe("rename-form");
        expect(child(restored, "name").props.label).toBe("Rename");
      } finally {
        if (originalName)
          Object.defineProperty(runtimeConstructor, "name", originalName);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it("invalidates the compiled plan when the constructor prototype parent changes", () => {
    @model()
    class ParentGuardBaseA extends Model {
      constructor(arg?: ModelArg<ParentGuardBaseA>) {
        super(arg);
      }
    }

    @model()
    class ParentGuardBaseB extends Model {
      constructor(arg?: ModelArg<ParentGuardBaseB>) {
        super(arg);
      }
    }

    @uimodel("parent-guard-form")
    @model()
    class ParentGuardModel extends ParentGuardBaseA {
      @uielement("parent-guard-field", { label: "Guarded" })
      name!: string;

      constructor(arg?: ModelArg<ParentGuardModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const instance = new ParentGuardModel({ name: "x" });
    engine.render(instance, { operation: OperationKeys.READ });
    const spy = jest.spyOn(Metadata, "get");
    const uiReads = () =>
      spy.mock.calls.filter(
        ([, key]) =>
          typeof key === "string" &&
          (key === UIKeys.REFLECT || key.startsWith(`${UIKeys.REFLECT}.`))
      );
    try {
      engine.render(instance, { operation: OperationKeys.READ });
      expect(uiReads()).toHaveLength(0);

      const runtimeConstructor = instance.constructor as typeof ParentGuardModel;
      const originalParent = Object.getPrototypeOf(runtimeConstructor);
      Object.setPrototypeOf(runtimeConstructor, ParentGuardBaseB);
      try {
        expect(Object.getPrototypeOf(runtimeConstructor)).toBe(ParentGuardBaseB);
        const recompiled = engine.render(instance, {
          operation: OperationKeys.READ,
        });
        expect(uiReads().length).toBeGreaterThan(0);
        expect(recompiled.tag).toBe("parent-guard-form");
        expect(child(recompiled, "name").props.label).toBe("Guarded");
      } finally {
        Object.setPrototypeOf(runtimeConstructor, originalParent);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps validation attributes, types and custom validator messages consistent across cached renders", () => {
    @uimodel("validation-form")
    @model()
    class ValidationModel extends Model {
      @required()
      @minlength(3)
      @uielement("validation-field", { label: "Name" })
      name!: string;

      @date("yyyy/MM/dd")
      @required()
      @uielement("validation-field", { label: "Date" })
      birthdate!: Date;

      @uiMemoCustom(CUSTOM_VALIDATION_MESSAGE)
      @uielement("validation-field", { label: "Code" })
      code!: string;

      constructor(arg?: ModelArg<ValidationModel>) {
        super(arg);
      }
    }

    const engine = new MemoTestEngine();
    const instance = new ValidationModel({
      name: "abc",
      birthdate: new Date("2026-01-02T00:00:00.000Z"),
      code: "OK-1",
    });
    const first = engine.render(instance, { operation: OperationKeys.READ });
    const nameField = child(first, "name");
    expect(nameField.props.required).toBe(true);
    expect(nameField.props.minlength).toBe(3);
    expect(nameField.props.type).toBe("text");
    const dateField = child(first, "birthdate");
    expect(dateField.props.type).toBe("date");
    expect(dateField.props.format).toBe("yyyy/MM/dd");
    const codeField = child(first, "code");
    expect(codeField.props.type).toBe("text");
    expect(codeField.props.subType).toBe(CUSTOM_VALIDATION_KEY);
    expect(codeField.props.validationMessage).toBe(CUSTOM_VALIDATION_MESSAGE);

    nameField.props.minlength = 999;
    dateField.props.format = "mutated";
    codeField.props.validationMessage = "mutated";
    (codeField.props as Record<string, unknown>).subType = "mutated";

    const second = engine.render(instance, { operation: OperationKeys.READ });
    expect(child(second, "name").props.required).toBe(true);
    expect(child(second, "name").props.minlength).toBe(3);
    expect(child(second, "name").props.type).toBe("text");
    expect(child(second, "birthdate").props.type).toBe("date");
    expect(child(second, "birthdate").props.format).toBe("yyyy/MM/dd");
    expect(child(second, "code").props.type).toBe("text");
    expect(child(second, "code").props.subType).toBe(CUSTOM_VALIDATION_KEY);
    expect(child(second, "code").props.validationMessage).toBe(
      CUSTOM_VALIDATION_MESSAGE
    );
  });

  it("honors overridden resolveVisibility hooks on repeated cached renders", () => {
    @uimodel("visibility-hook-form")
    @showFor("tenant:alpha")
    @model()
    class VisibilityHookModel extends Model {
      @uielement("visibility-hook-field", { label: "Public" })
      publicField!: string;

      @uielement("visibility-hook-field", { label: "Secret" })
      @showFor("tenant:alpha")
      secretField!: string;

      constructor(arg?: ModelArg<VisibilityHookModel>) {
        super(arg);
      }
    }

    class FieldHidingEngine extends MemoTestEngine {
      protected resolveVisibility(
        target: object,
        property: string | undefined,
        context: UIVisibilityContext
      ): UIVisibilityResolution {
        if (property === "secretField")
          return {
            renderSatisfied: false,
            hideSatisfied: false,
            visible: false,
          };
        return super.resolveVisibility(target, property, context);
      }
    }

    class ClassHidingEngine extends MemoTestEngine {
      protected resolveVisibility(
        target: object,
        property: string | undefined,
        context: UIVisibilityContext
      ): UIVisibilityResolution {
        if (property === undefined)
          return {
            renderSatisfied: false,
            hideSatisfied: false,
            visible: false,
          };
        return super.resolveVisibility(target, property, context);
      }
    }

    const instance = new VisibilityHookModel({
      publicField: "public",
      secretField: "secret",
    });
    const globals = {
      operation: OperationKeys.READ,
      namespace: "tenant:alpha",
    };

    const base = new MemoTestEngine();
    expect(childNames(base.render(instance, globals))).toEqual([
      "publicField",
      "secretField",
    ]);

    const fieldHiding = new FieldHidingEngine();
    const firstFieldHidden = fieldHiding.render(instance, globals);
    const secondFieldHidden = fieldHiding.render(instance, globals);
    expect(childNames(firstFieldHidden)).toEqual(["publicField"]);
    expect(childNames(secondFieldHidden)).toEqual(["publicField"]);

    const classHiding = new ClassHidingEngine();
    const firstClassHidden = classHiding.render(instance, globals);
    const secondClassHidden = classHiding.render(instance, globals);
    expect(firstClassHidden.renderSatisfied).toBe(false);
    expect(secondClassHidden.renderSatisfied).toBe(false);
    expect(firstClassHidden.children).toBeUndefined();
    expect(secondClassHidden.children).toBeUndefined();
  });

  it("bypasses the compiled plan cache when Metadata.revision is non-finite", () => {
    const engine = new MemoTestEngine();
    const instance = new MemoModel({ id: 1, name: "alpha", flag: true });
    const globals = { operation: OperationKeys.READ };
    engine.render(instance, globals);

    const descriptor = Object.getOwnPropertyDescriptor(Metadata, "revision");
    const spy = jest.spyOn(Metadata, "get");
    const uiReads = () =>
      spy.mock.calls.filter(
        ([, key]) =>
          typeof key === "string" &&
          (key === UIKeys.REFLECT || key.startsWith(`${UIKeys.REFLECT}.`))
      );
    try {
      engine.render(instance, globals);
      expect(uiReads()).toHaveLength(0);
      for (const revision of [NaN, Infinity, -Infinity, undefined]) {
        spy.mockClear();
        Object.defineProperty(Metadata, "revision", {
          configurable: true,
          get: () => revision,
        });
        const rendered = engine.render(instance, globals);
        expect(rendered.tag).toBe("memo-form");
        expect(childNames(rendered)).toEqual(["id", "name", "flag"]);
        expect(uiReads().length).toBeGreaterThan(0);
      }
    } finally {
      if (descriptor)
        Object.defineProperty(Metadata, "revision", descriptor);
      else
        delete (Metadata as unknown as Record<string, unknown>)["revision"];
      spy.mockRestore();
    }
  });
});
