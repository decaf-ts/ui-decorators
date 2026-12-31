import { it } from "@decaf-ts/for-testing";
import {
  escapeHtml,
  FieldProperties,
  formatByType,
  generateUIModelID,
  HTML5InputTypes,
  parseToNumber,
  parseValueByType,
  revertHtml,
  UIKeys,
} from "../../src";
import { id } from "@decaf-ts/db-decorators";
import { Model } from "@decaf-ts/decorator-validation";

class TestModel extends Model {
  @id()
  id: number = 0;

  constructor(id: number) {
    super();
    this.id = id;
  }
}

class TestNoIdModel extends Model {
  id: number = 0;

  constructor(id: number) {
    super();
    this.id = id;
  }
}

describe("UI Utils", () => {
  describe("formatByType", () => {
    it("should format a date if type is UIKeys.DATE", () => {
      const date = new Date();
      date.setFullYear(2024);
      date.setMonth(0);
      date.setDate(1);
      const result = formatByType(UIKeys.DATE, date, "yyyy-MM-dd");
      expect(typeof result).toBe("string");
      expect(result).toEqual("2024-01-01");
    });

    it("should return the value directly if type is not DATE", () => {
      const random = Math.random();
      const result = formatByType("text", random);
      expect(result).toBe(random);
    });

    it("should return boolean values unchanged for checkbox fields", () => {
      expect(formatByType(HTML5InputTypes.CHECKBOX, false)).toBe(false);
      expect(formatByType(HTML5InputTypes.CHECKBOX, true)).toBe(true);
    });

    it("should format a date-only string on its own calendar day", () => {
      expect(formatByType(UIKeys.DATE, "2026-12-07", "yyyy-MM-dd")).toBe(
        "2026-12-07"
      );
      expect(formatByType(UIKeys.DATE, "2026-12-07")).toBe("2026-12-07");
    });

    it("should format a Date, a number and an empty value", () => {
      const date = new Date(2026, 11, 7);
      expect(formatByType(UIKeys.DATE, date, "yyyy-MM-dd")).toBe("2026-12-07");
      const timestamp = new Date(2026, 11, 7).getTime();
      expect(formatByType(UIKeys.DATE, timestamp, "yyyy-MM-dd")).toBe(
        "2026-12-07"
      );
      expect(formatByType(UIKeys.DATE, "", "yyyy-MM-dd")).toBe("");
      expect(formatByType(UIKeys.DATE, null, "yyyy-MM-dd")).toBe("");
    });
  });

  describe("parseValueByType", () => {
    it("should convert a numeric string to a number", () => {
      const result = parseValueByType(
        HTML5InputTypes.NUMBER,
        "42",
        {} as FieldProperties
      );
      expect(result).toBe(42);
    });

    it("should convert a numeric timestamp to Date", () => {
      const timestamp = Date.now();
      const result = parseValueByType(
        HTML5InputTypes.DATE,
        timestamp,
        {} as FieldProperties
      );
      expect(result).toBeInstanceOf(Date);
      expect((result as Date).getTime()).toBe(timestamp);
    });

    it("should parse a string date with format", () => {
      const result = parseValueByType(HTML5InputTypes.DATE, "2024-05-16", {
        format: "yyyy-MM-dd",
      } as FieldProperties);
      expect(result).toBeInstanceOf(Date);
    });

    it("should preserve boolean values", () => {
      const props: FieldProperties = {
        name: "enabled",
        path: "enabled",
        type: HTML5InputTypes.CHECKBOX,
        value: false,
      };
      expect(parseValueByType(HTML5InputTypes.CHECKBOX, props.value, props)).toBe(
        false
      );
      expect(
        parseValueByType(HTML5InputTypes.CHECKBOX, true, props)
      ).toBe(true);
    });

    it("should escape HTML if type is string", () => {
      const html = "<b>&Test</b>";
      const result = parseValueByType("text", html, {} as FieldProperties);
      expect(result).toBe("&lt;b&gt;&amp;Test&lt;/b&gt;");
    });

    it("should throw an error if value can't be parsed", () => {
      expect(() => {
        parseValueByType("number", {} as any, {} as FieldProperties);
      }).toThrow(/Failed to parse value/);
    });

    it("should parse a month value like a date", () => {
      const result = parseValueByType(
        HTML5InputTypes.MONTH,
        "2026-12",
        {} as FieldProperties
      );
      expect(result).toBeInstanceOf(Date);
      expect((result as Date).getUTCFullYear()).toBe(2026);
      expect((result as Date).getUTCMonth()).toBe(11);
    });

    it("should apply the field format when parsing a month value", () => {
      const result = parseValueByType(HTML5InputTypes.MONTH, "2026-12", {
        format: "yyyy-MM",
      } as FieldProperties);
      expect(result).toBeInstanceOf(Date);
    });

    it("should reject a blank month value like a blank date", () => {
      expect(() =>
        parseValueByType(HTML5InputTypes.MONTH, "", {} as FieldProperties)
      ).toThrow(/Failed to parse value/);
    });

    it("should keep week and time values as strings", () => {
      expect(
        parseValueByType(
          HTML5InputTypes.WEEK,
          "2026-W01",
          {} as FieldProperties
        )
      ).toBe("2026-W01");
      expect(
        parseValueByType(HTML5InputTypes.TIME, "10:30", {} as FieldProperties)
      ).toBe("10:30");
    });

    it("should parse a date-only string as local midnight of that day", () => {
      const result = parseValueByType(
        HTML5InputTypes.DATE,
        "2026-12-07",
        {} as FieldProperties
      ) as Date;
      expect(result).toBeInstanceOf(Date);
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(11);
      expect(result.getDate()).toBe(7);
    });

    it("should keep Date and number inputs in the date branch", () => {
      const date = new Date(2026, 11, 7);
      expect(
        (
          parseValueByType(
            HTML5InputTypes.DATE,
            date as any,
            {} as FieldProperties
          ) as Date
        ).getTime()
      ).toBe(date.getTime());
      const timestamp = new Date(2026, 11, 7).getTime();
      const result = parseValueByType(
        HTML5InputTypes.DATE,
        timestamp,
        {} as FieldProperties
      );
      expect((result as Date).getTime()).toBe(timestamp);
    });

    it("should HTML-escape week and time string values", () => {
      expect(
        parseValueByType(
          HTML5InputTypes.TIME,
          '10:30"<',
          {} as FieldProperties
        )
      ).toBe("10:30&quot;&lt;");
    });
  });

  describe("parseToNumber", () => {
    it("should return the value if it's already a number", () => {
      expect(parseToNumber(10)).toBe(10);
    });

    it("should parse a numeric string to number", () => {
      expect(parseToNumber("15.5")).toBe(15.5);
    });

    it("should return undefined for non-numeric string", () => {
      expect(parseToNumber("abc")).toBeUndefined();
    });
  });

  describe("escapeHtml", () => {
    it("should escape HTML special characters", () => {
      const input = "<div>& test ></div>";
      const expected = "&lt;div&gt;&amp; test &gt;&lt;/div&gt;";
      expect(escapeHtml(input)).toBe(expected);
    });

    it("should return empty value if input is empty", () => {
      expect(escapeHtml("")).toBe("");
    });
  });

  describe("revertHtml", () => {
    it("should revert escaped HTML characters", () => {
      const input = "&lt;div&gt;&amp; test&lt;/div&gt;";
      expect(revertHtml(input)).toBe("<div>& test</div>");
    });
  });

  describe("generateUIModelID", () => {
    it("should generate an ID using the model class name and ID", () => {
      const id = generateUIModelID(new TestModel(101) as any);
      expect(id).toEqual("TestModel-101");
    });

    it("preserves a primary key value of zero", () => {
      expect(generateUIModelID(new TestModel(0) as any)).toEqual("TestModel-0");
    });

    it("should generate a deterministic content-based ID when no primary key is declared", () => {
      const first = generateUIModelID(new TestNoIdModel(102) as any);
      const second = generateUIModelID(new TestNoIdModel(102) as any);
      expect(first).toMatch(/^TestNoIdModel-\d{20}$/);
      expect(first.slice("TestNoIdModel-".length)).toHaveLength(20);
      expect(first).toEqual(second);
      expect(generateUIModelID(new TestNoIdModel(103) as any)).not.toEqual(
        first
      );
    });

    it("should fallback to a deterministic hash if ID extraction fails", () => {
      const invalidModelId = generateUIModelID({} as any);
      expect(invalidModelId).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID({} as any)).toEqual(invalidModelId);
    });

    it("hashes a deeply nested object without overflowing the stack", () => {
      const root: Record<string, unknown> = {};
      let current = root;
      for (let i = 0; i < 20000; i++) {
        const next: Record<string, unknown> = {};
        current.child = next;
        current = next;
      }
      const first = generateUIModelID(root as any);
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID(root as any)).toEqual(first);
    });

    it("hashes a shared diamond DAG in bounded time with a stable id", () => {
      let current: Record<string, unknown> = { value: 1 };
      for (let i = 0; i < 20; i++) {
        current = { left: current, right: current };
      }
      const started = Date.now();
      const first = generateUIModelID(current as any);
      const elapsed = Date.now() - started;
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(elapsed).toBeLessThan(1000);
      expect(generateUIModelID(current as any)).toEqual(first);
    });

    it("hashes cyclic objects deterministically", () => {
      const cyclic: Record<string, unknown> = { label: "cycle" };
      cyclic.self = cyclic;
      const branch: Record<string, unknown> = { parent: cyclic };
      cyclic.branch = branch;

      const first = generateUIModelID(cyclic as any);
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID(cyclic as any)).toEqual(first);
    });

    it("skips accessor getters and never invokes them while hashing", () => {
      let getterCalls = 0;
      const model: Record<string, unknown> = { data: "value" };
      Object.defineProperty(model, "computed", {
        enumerable: true,
        configurable: true,
        get() {
          getterCalls++;
          return "computed";
        },
      });

      const first = generateUIModelID(model as any);
      expect(getterCalls).toBe(0);
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID(model as any)).toEqual(first);
      expect(getterCalls).toBe(0);
    });

    it("returns a deterministic fail-safe id when an enumerable getter throws", () => {
      const model: Record<string, unknown> = { data: "value" };
      Object.defineProperty(model, "boom", {
        enumerable: true,
        configurable: true,
        get() {
          throw new Error("boom");
        },
      });

      let first = "";
      expect(() => {
        first = generateUIModelID(model as any);
      }).not.toThrow();
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID(model as any)).toEqual(first);
    });

    it("returns a deterministic fail-safe id when a Proxy trap throws", () => {
      const proxy = new Proxy(
        { data: "value" },
        {
          ownKeys() {
            throw new Error("ownKeys trap");
          },
        }
      );

      let first = "";
      expect(() => {
        first = generateUIModelID(proxy as any);
      }).not.toThrow();
      expect(first).toMatch(/^Object-\d{20}$/);
      expect(generateUIModelID(proxy as any)).toEqual(first);
    });

    it("distinguishes Map, Set, arrays and plain objects when hashing", () => {
      const mapId = generateUIModelID({ value: new Map() } as any);
      const setId = generateUIModelID({ value: new Set() } as any);
      const arrayId = generateUIModelID({ value: [] } as any);
      const plainId = generateUIModelID({ value: {} } as any);
      expect(new Set([mapId, setId, arrayId, plainId]).size).toBe(4);

      expect(
        generateUIModelID({ value: new Map([["k", 1]]) } as any)
      ).not.toEqual(
        generateUIModelID({ value: { k: 1 } } as any)
      );
      expect(
        generateUIModelID({ value: new Map([["k", 1]]) } as any)
      ).not.toEqual(
        generateUIModelID({ value: new Map([["k", 2]]) } as any)
      );
      expect(
        generateUIModelID({ value: new Set(["a"]) } as any)
      ).not.toEqual(
        generateUIModelID({ value: new Set(["b"]) } as any)
      );
    });

    it("bounds long strings and keys deterministically", () => {
      const sharedPrefix = "x".repeat(1000);
      const longStringA = `${sharedPrefix}a${"y".repeat(100000)}`;
      const longStringB = `${sharedPrefix}b${"y".repeat(100000)}`;
      const differentPrefix = `${"z".repeat(1000)}${"y".repeat(100000)}`;
      const longKey = "k".repeat(20000);

      const started = Date.now();
      const firstA = generateUIModelID({ text: longStringA } as any);
      const secondA = generateUIModelID({ text: longStringA } as any);
      const firstB = generateUIModelID({ text: longStringB } as any);
      const different = generateUIModelID({ text: differentPrefix } as any);
      const firstKey = generateUIModelID({ [longKey]: 1 } as any);
      const secondKey = generateUIModelID({ [longKey]: 1 } as any);
      const elapsed = Date.now() - started;

      expect(firstA).toMatch(/^Object-\d{20}$/);
      expect(secondA).toEqual(firstA);
      expect(firstB).toEqual(firstA);
      expect(different).not.toEqual(firstA);
      expect(firstKey).toMatch(/^Object-\d{20}$/);
      expect(secondKey).toEqual(firstKey);
      expect(elapsed).toBeLessThan(2000);
    });

    it("does not use timestamps for pk-less or invalid models", () => {
      const nowSpy = jest.spyOn(Date, "now");
      try {
        nowSpy.mockReturnValue(1000);
        const pkLessFirst = generateUIModelID(new TestNoIdModel(102) as any);
        const invalidFirst = generateUIModelID({} as any);
        nowSpy.mockReturnValue(9000000000000);
        const pkLessSecond = generateUIModelID(new TestNoIdModel(102) as any);
        const invalidSecond = generateUIModelID({} as any);
        expect(pkLessSecond).toEqual(pkLessFirst);
        expect(invalidSecond).toEqual(invalidFirst);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("produces equal content hashes for equivalent pk-less models", () => {
      class EquivalentModel extends Model {
        label = "same";
        count = 2;

        constructor(label = "same", count = 2) {
          super();
          this.label = label;
          this.count = count;
        }
      }
      const equivalent = generateUIModelID(new EquivalentModel() as any);
      expect(equivalent).toMatch(/^EquivalentModel-\d{20}$/);
      expect(generateUIModelID(new EquivalentModel() as any)).toEqual(
        equivalent
      );
      expect(generateUIModelID(new EquivalentModel() as any)).not.toEqual(
        generateUIModelID(new EquivalentModel("different", 2) as any)
      );
    });
  });
});
