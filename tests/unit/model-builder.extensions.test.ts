import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import { ModelBuilder } from "@decaf-ts/decorator-validation";
import {
  installUiDecorators,
  uninstallUiDecorators,
  UIKeys,
} from "../../src";

describe("ui-decorators ModelBuilder extensions", () => {
  beforeEach(() => {
    installUiDecorators();
  });

  afterEach(() => {
    uninstallUiDecorators();
  });

  it("records UI metadata when builder helpers run", () => {
    const builder = ModelBuilder.builder();
    builder.setName("UiBuilderModel");

    builder.uimodel("panel", { foo: "bar" });
    builder.renderedBy("react");
    builder.uilistmodel("li", { index: 1 });
    builder.uihandlers({ onClick: () => {} });
    builder.uilayout("section", 2, 2, { layout: true });
    builder.uisteppedmodel("wizard", 3, true, { paginated: true });

    const Dynamic = builder.build();

    expect(
      Metadata.get(Dynamic, Metadata.key(UIKeys.REFLECT, UIKeys.UIMODEL))
    ).toBeDefined();
    expect(
      Metadata.get(Dynamic, Metadata.key(UIKeys.REFLECT, UIKeys.RENDERED_BY))
    ).toEqual("react");
    expect(
      Metadata.get(Dynamic, Metadata.key(UIKeys.REFLECT, UIKeys.UILISTMODEL))
    ).toBeDefined();
    expect(
      Metadata.get(Dynamic, Metadata.key(UIKeys.REFLECT, UIKeys.HANDLERS))
    ).toBeDefined();
    expect(
      Metadata.get(Dynamic, Metadata.key(UIKeys.REFLECT, UIKeys.UILAYOUT))
    ).toBeDefined();
  });

  it("only exposes builder helpers while installed", () => {
    uninstallUiDecorators();
    expect((ModelBuilder.prototype as any).uimodel).toBeUndefined();
    expect((ModelBuilder.prototype as any).renderedBy).toBeUndefined();
    expect((ModelBuilder.prototype as any).uilistmodel).toBeUndefined();
    expect((ModelBuilder.prototype as any).uihandlers).toBeUndefined();
    expect((ModelBuilder.prototype as any).uilayout).toBeUndefined();
    expect((ModelBuilder.prototype as any).uisteppedmodel).toBeUndefined();

    installUiDecorators();
    expect(typeof (ModelBuilder.prototype as any).uimodel).toBe("function");
    expect(typeof (ModelBuilder.prototype as any).renderedBy).toBe("function");
    expect(typeof (ModelBuilder.prototype as any).uilistmodel).toBe(
      "function"
    );
    expect(typeof (ModelBuilder.prototype as any).uihandlers).toBe("function");
    expect(typeof (ModelBuilder.prototype as any).uilayout).toBe("function");
    expect(typeof (ModelBuilder.prototype as any).uisteppedmodel).toBe(
      "function"
    );
  });
});
