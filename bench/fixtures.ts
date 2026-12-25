import "reflect-metadata";
import {
  Model,
  ModelArg,
  model,
  required,
} from "@decaf-ts/decorator-validation";
import { id } from "@decaf-ts/db-decorators";
import { uichild, uielement, uimodel } from "../src";

type AnyDecorator = (target: any, propertyKey?: any) => any;

function applyPropertyDecorators(
  target: any,
  propertyKey: string,
  designType: unknown,
  decorators: AnyDecorator[]
): void {
  Reflect.defineMetadata("design:type", designType, target, propertyKey);
  for (const decorator of [...decorators].reverse()) {
    decorator(target, propertyKey);
  }
}

function defineSequenceModel(
  name: string,
  propCount: number,
  tag: string = "bench-form"
): typeof Model {
  class GeneratedModel extends Model {
    constructor(arg?: ModelArg<GeneratedModel>) {
      super(arg);
    }
  }
  Object.defineProperty(GeneratedModel, "name", {
    value: name,
    configurable: true,
  });

  for (let index = 0; index < propCount; index += 1) {
    const key = index === 0 ? "id" : `field${index}`;
    const decorators: AnyDecorator[] = [];
    if (index === 0) decorators.push(id());
    else if (index % 3 === 0) decorators.push(required());
    decorators.push(uielement("bench-field", { label: `Bench ${key}` }));
    applyPropertyDecorators(
      GeneratedModel.prototype,
      key,
      index === 0 ? Number : String,
      decorators
    );
  }

  const Decorated: any = model()(GeneratedModel) ?? GeneratedModel;
  uimodel(tag)(Decorated);
  return Decorated;
}

export const BenchModel10 = defineSequenceModel("BenchModel10", 10);
export const BenchModel50 = defineSequenceModel("BenchModel50", 50);
export const BenchChildModel = defineSequenceModel(
  "BenchChildModel",
  4,
  "bench-child-form"
);

function defineNestedModel(): typeof Model {
  class BenchNestedModelBase extends Model {
    constructor(arg?: ModelArg<BenchNestedModelBase>) {
      super(arg);
    }
  }
  Object.defineProperty(BenchNestedModelBase, "name", {
    value: "BenchNestedModel",
    configurable: true,
  });

  applyPropertyDecorators(BenchNestedModelBase.prototype, "id", Number, [
    id(),
    uielement("bench-field", { label: "Bench id" }),
  ]);
  for (let index = 1; index <= 5; index += 1) {
    applyPropertyDecorators(
      BenchNestedModelBase.prototype,
      `field${index}`,
      String,
      [
        ...(index % 3 === 0 ? [required()] : []),
        uielement("bench-field", { label: `Bench field${index}` }),
      ]
    );
  }
  Reflect.defineMetadata(
    "design:type",
    Object,
    BenchNestedModelBase.prototype,
    "child"
  );
  uichild(BenchChildModel.name, "bench-child")(
    BenchNestedModelBase.prototype,
    "child"
  );

  const Decorated: any = model()(BenchNestedModelBase) ?? BenchNestedModelBase;
  uimodel("bench-form")(Decorated);
  return Decorated;
}

export const BenchNestedModel = defineNestedModel();

export function sequenceValues(count: number): Record<string, unknown> {
  const values: Record<string, unknown> = { id: 1 };
  for (let index = 1; index < count; index += 1) {
    values[`field${index}`] = `value-${index}`;
  }
  return values;
}

export function createModel10(): Model {
  return new BenchModel10(sequenceValues(10));
}

export function createModel50(): Model {
  return new BenchModel50(sequenceValues(50));
}

export function createNestedModel(): Model {
  const child = new BenchChildModel(sequenceValues(4));
  return new BenchNestedModel({
    ...sequenceValues(6),
    child,
  });
}
