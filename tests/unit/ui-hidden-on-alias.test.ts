import { it } from "@decaf-ts/for-testing";
import {
  getUIAttributeKey,
  getVisibilityGates,
  hideFor,
  hideOn,
  hidden,
  renderIf,
  UIKeys,
  uielement,
  uimodel,
  visibleIf,
} from "../../src";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";
import { Metadata } from "@decaf-ts/decoration";

@uimodel("decaf-crud-form")
@model()
class HiddenOnAliasModel extends Model {
  @uielement("input")
  @hidden()
  alwaysHidden!: string;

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
  @visibleIf(({ operation }) => operation === OperationKeys.READ, {
    id: "read-only",
  })
  readOnly!: string;

  @uielement("input")
  plain!: string;

  constructor(arg?: ModelArg<HiddenOnAliasModel>) {
    super(arg);
  }
}

type Expected = boolean | string[];

const HIDDEN_ON = (Model as any).uiHiddenOn as (
  model: any,
  prop: string,
  op?: string
) => Expected;

const UI_IS_HIDDEN_ON = (Model as any).uiIsHiddenOn as (
  model: any,
  prop: string,
  op?: string
) => Expected;

describe("Model.uiHiddenOn alias", () => {
  it("resolves uiHiddenOn and uiIsHiddenOn to the same runtime function", () => {
    expect(typeof HIDDEN_ON).toBe("function");
    expect(typeof UI_IS_HIDDEN_ON).toBe("function");
    expect(HIDDEN_ON).toBe(UI_IS_HIDDEN_ON);
  });

  it("returns the authored hidden operations array when no operation is supplied", () => {
    expect(HIDDEN_ON(HiddenOnAliasModel, "alwaysHidden")).toEqual([
      OperationKeys.CREATE,
      OperationKeys.READ,
      OperationKeys.UPDATE,
      OperationKeys.DELETE,
    ]);
    expect(HIDDEN_ON(HiddenOnAliasModel, "hiddenOnCreate")).toEqual([
      OperationKeys.CREATE,
    ]);
    expect(
      Metadata.get(
        HiddenOnAliasModel,
        getUIAttributeKey("alwaysHidden", UIKeys.HIDDEN)
      )
    ).toEqual([
      OperationKeys.CREATE,
      OperationKeys.READ,
      OperationKeys.UPDATE,
      OperationKeys.DELETE,
    ]);
  });

  it("reads visibility gates when no authored hidden metadata exists", () => {
    expect(getVisibilityGates(HiddenOnAliasModel, "hiddenForBeta").length)
      .toBeGreaterThan(0);
    expect(getVisibilityGates(HiddenOnAliasModel, "onlyForAlpha").length)
      .toBeGreaterThan(0);
    expect(getVisibilityGates(HiddenOnAliasModel, "readOnly").length)
      .toBeGreaterThan(0);
    expect(getVisibilityGates(HiddenOnAliasModel, "plain")).toEqual([]);
  });

  const cases: Array<[string, string | undefined, Expected]> = [
    ["alwaysHidden", undefined, [
      OperationKeys.CREATE,
      OperationKeys.READ,
      OperationKeys.UPDATE,
      OperationKeys.DELETE,
    ]],
    ["alwaysHidden", OperationKeys.CREATE, true],
    ["alwaysHidden", OperationKeys.READ, true],
    ["alwaysHidden", OperationKeys.UPDATE, true],
    ["alwaysHidden", OperationKeys.DELETE, true],

    ["hiddenOnCreate", undefined, [OperationKeys.CREATE]],
    ["hiddenOnCreate", OperationKeys.CREATE, true],
    ["hiddenOnCreate", OperationKeys.READ, false],
    ["hiddenOnCreate", OperationKeys.UPDATE, false],
    ["hiddenOnCreate", OperationKeys.DELETE, false],

    ["hiddenForBeta", undefined, true],
    ["hiddenForBeta", OperationKeys.READ, false],

    ["onlyForAlpha", undefined, false],
    ["onlyForAlpha", OperationKeys.READ, true],
    ["onlyForAlpha", OperationKeys.CREATE, true],

    ["readOnly", undefined, false],
    ["readOnly", OperationKeys.READ, false],
    ["readOnly", OperationKeys.CREATE, true],
    ["readOnly", OperationKeys.UPDATE, true],

    ["plain", undefined, false],
    ["plain", OperationKeys.READ, false],
    ["plain", OperationKeys.CREATE, false],
  ];

  it.each(cases)(
    "uiHiddenOn and uiIsHiddenOn agree for %s with op %s",
    (prop, op, expected) => {
      const viaAlias =
        op === undefined
          ? HIDDEN_ON(HiddenOnAliasModel, prop)
          : HIDDEN_ON(HiddenOnAliasModel, prop, op);
      const viaCanonical =
        op === undefined
          ? UI_IS_HIDDEN_ON(HiddenOnAliasModel, prop)
          : UI_IS_HIDDEN_ON(HiddenOnAliasModel, prop, op);

      expect(viaAlias).toEqual(expected);
      expect(viaCanonical).toEqual(expected);
      expect(viaAlias).toEqual(viaCanonical);
    }
  );
});
