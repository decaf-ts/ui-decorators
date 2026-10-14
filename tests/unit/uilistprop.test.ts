import { Model, model } from "@decaf-ts/decorator-validation";
import { Metadata } from "@decaf-ts/decoration";
import {
  getUIAttributeKey,
  RenderingEngine,
  UIKeys,
  uilistmodel,
  uilistprop,
  uitablecol,
} from "../../src";

const valueParserFn = (instance: unknown, propName: string, value: unknown) =>
  `${propName}: ${String(value)}`;

function listPropMetadata(modelClass: typeof Model, property: string) {
  return Metadata.get(
    modelClass,
    getUIAttributeKey(property, UIKeys.UILISTPROP)
  );
}

class TestEngine extends RenderingEngine<void> {
  constructor() {
    super("test");
  }

  async initialize(): Promise<void> {}

  async render<M extends Model>(instance: M, props: Record<string, unknown>) {
    return this.toFieldDefinition(instance, props);
  }

  async getModal(): Promise<any> {
    return undefined;
  }

  async getToast(): Promise<any> {
    return undefined;
  }

  async getSpinner(): Promise<any> {
    return undefined;
  }

  router(): any {
    return undefined;
  }
}

describe("uilistprop", () => {
  const engine = new TestEngine();

  beforeAll(async () => {
    await engine.initialize();
  });

  it("records a shorthand parser by reference", () => {
    @model()
    class ShorthandModel extends Model {
      @uilistprop("info", valueParserFn)
      info!: string;
    }

    const metadata = listPropMetadata(ShorthandModel, "info");

    expect(metadata).toEqual({
      name: "info",
      props: { valueParserFn },
    });
    expect(metadata.props.valueParserFn).toBe(valueParserFn);
  });

  it("defaults the shorthand name to the property key", () => {
    @model()
    class UnnamedShorthandModel extends Model {
      @uilistprop(undefined, valueParserFn)
      createdAt!: Date;
    }

    const metadata = listPropMetadata(UnnamedShorthandModel, "createdAt");

    expect(metadata).toEqual({
      name: "createdAt",
      props: { valueParserFn },
    });
    expect(metadata.props.valueParserFn).toBe(valueParserFn);
  });

  it("preserves the existing object form", () => {
    @model()
    class ObjectFormModel extends Model {
      @uilistprop("title")
      title!: string;

      @uilistprop("x", { class: "a" })
      x!: string;

      @uilistprop("y", { valueParserFn })
      y!: string;
    }

    expect(listPropMetadata(ObjectFormModel, "title")).toEqual({
      name: "title",
      props: {},
    });
    expect(listPropMetadata(ObjectFormModel, "x")).toEqual({
      name: "x",
      props: { class: "a" },
    });
    const yMetadata = listPropMetadata(ObjectFormModel, "y");
    expect(yMetadata).toEqual({ name: "y", props: { valueParserFn } });
    expect(yMetadata.props.valueParserFn).toBe(valueParserFn);
  });

  it("keeps uitablecol metadata unchanged", () => {
    @model()
    class TableColumnModel extends Model {
      @uitablecol(2, valueParserFn)
      amount!: number;

      @uitablecol()
      last!: string;
    }

    const amountMetadata = listPropMetadata(TableColumnModel, "amount");
    expect(amountMetadata).toEqual({
      name: "amount",
      props: { sequence: 2, valueParserFn },
    });
    expect(amountMetadata.props.valueParserFn).toBe(valueParserFn);
    expect(listPropMetadata(TableColumnModel, "last")).toEqual({
      name: "last",
      props: { sequence: UIKeys.LAST },
    });
    expect(listPropMetadata(TableColumnModel, "last").props).not.toHaveProperty(
      "valueParserFn"
    );
  });

  it("keeps shorthand and object-form props isolated across properties", () => {
    @model()
    class SeparatePropsModel extends Model {
      @uilistprop("info", valueParserFn)
      info!: string;

      @uilistprop("title", { class: "a" })
      title!: string;
    }

    expect(listPropMetadata(SeparatePropsModel, "info")).toEqual({
      name: "info",
      props: { valueParserFn },
    });
    expect(listPropMetadata(SeparatePropsModel, "title")).toEqual({
      name: "title",
      props: { class: "a" },
    });
  });

  it("keeps the existing toFieldDefinition mapper for list props and table columns", async () => {
    @model()
    @uilistmodel("li", { class: "item" })
    class RenderedListModel extends Model {
      @uilistprop("title")
      title!: string;

      @uitablecol(2, valueParserFn)
      amount!: number;

      @uitablecol()
      last!: string;

      constructor() {
        super();
      }
    }

    const definition = engine["toFieldDefinition"](new RenderedListModel(), {});

    expect(definition.item?.props?.mapper).toEqual({
      title: "title",
      amount: { sequence: 2, valueParserFn },
      last: { sequence: "last" },
    });
  });

  it("characterizes current shorthand rendering behavior as a known follow-up", async () => {
    @model()
    @uilistmodel("li")
    class ShorthandRenderingModel extends Model {
      @uilistprop("info", valueParserFn)
      info!: string;

      constructor() {
        super();
      }
    }

    const definition = engine["toFieldDefinition"](
      new ShorthandRenderingModel(),
      {}
    );

    // CURRENT behavior (known follow-up): the shorthand slot stays a property-key string and the parser lands in flat item props.
    expect(definition.item?.props?.mapper?.info).toBe("info");
    expect(definition.item?.props?.valueParserFn).toBe(valueParserFn);
  });
});
