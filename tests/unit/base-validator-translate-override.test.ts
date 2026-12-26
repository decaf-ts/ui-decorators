import { it } from "@decaf-ts/for-testing";
import {
  BaseValidator,
  MinValidator,
  RequiredValidator,
} from "@decaf-ts/decorator-validation";
import {
  installUiDecorators,
  UIValidator,
  uninstallUiDecorators,
} from "../../src";

class TestUIValidator extends UIValidator {
  constructor() {
    super();
  }

  override hasErrors(): string | undefined {
    return undefined;
  }
}

function createTranslateService(
  impl: (message: string, ...args: any[]) => any = (message, ...args) =>
    args.length
      ? `translated:${message}:${args.join(",")}`
      : `translated:${message}`
) {
  return { translate: jest.fn(impl) } as any;
}

describe("BaseValidator translateService override", function () {
  beforeEach(() => {
    (BaseValidator as any).translateService = undefined;
    (UIValidator as any).translateService = undefined;
    installUiDecorators();
  });

  afterEach(() => {
    (BaseValidator as any).translateService = undefined;
    (UIValidator as any).translateService = undefined;
    uninstallUiDecorators();
  });

  it("(a) keeps message formatting unchanged when no translateService is set", function () {
    const minValidator = new MinValidator();
    expect((minValidator as any).getMessage("The minimum value is {0}", 5)).toBe(
      "The minimum value is 5"
    );
    expect(minValidator.hasErrors(2, { min: 5 })).toBe(
      "The minimum value is 5"
    );

    const requiredValidator = new RequiredValidator();
    expect(requiredValidator.hasErrors("")).toBe("This field is required");
    expect(requiredValidator.hasErrors("present")).toBeUndefined();
  });

  it("(b) delegates to translateService.translate when BaseValidator.translateService is set", function () {
    const service = createTranslateService(
      (message, ...args) =>
        args.length
          ? `translated:${message}:${args.join(",")}`
          : `translated:${message}`
    );
    (BaseValidator as any).translateService = service;

    const requiredValidator = new RequiredValidator();
    expect((requiredValidator as any).getMessage("This field is required")).toBe(
      "translated:This field is required"
    );
    expect(service.translate).toHaveBeenCalledWith("This field is required");
    expect(requiredValidator.hasErrors("")).toBe(
      "translated:This field is required"
    );

    const minValidator = new MinValidator();
    expect(minValidator.hasErrors(2, { min: 5 })).toBe(
      "translated:The minimum value is {0}:5"
    );
  });

  it("(b) prefers an instance translateService over the BaseValidator static", function () {
    const classService = createTranslateService(() => "class");
    const instanceService = createTranslateService(() => "instance");
    (BaseValidator as any).translateService = classService;

    const validator = new RequiredValidator();
    (validator as any).translateService = instanceService;

    expect((validator as any).getMessage("This field is required")).toBe(
      "instance"
    );
    expect(instanceService.translate).toHaveBeenCalledWith(
      "This field is required"
    );
    expect(classService.translate).not.toHaveBeenCalled();
  });

  it("(c) does not recurse infinitely when no translateService is set", function () {
    expect((BaseValidator as any).translateService).toBeUndefined();

    const validator = new RequiredValidator();
    let result: string | undefined;
    expect(() => {
      result = (validator as any).getMessage("value {0}", "x");
    }).not.toThrow();
    expect(result).toBe("value x");

    expect(() => validator.hasErrors("")).not.toThrow();
    expect(validator.hasErrors("")).toBe("This field is required");
  });

  it("(d) keeps the UIValidator.translateService path working", function () {
    const service = createTranslateService(
      (message, ...args) => `ui:${message}:${args.join(",")}`
    );
    (UIValidator as any).translateService = service;

    const validator = new TestUIValidator();
    expect(validator.hasErrors()).toBeUndefined();
    expect((validator as any).getMessage("hello {0}", "world")).toBe(
      "ui:hello {0}:world"
    );
    expect(service.translate).toHaveBeenCalledWith("hello {0}", "world");
  });
});
