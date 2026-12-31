import {
  formatDate,
  Model,
  parseDate,
  ReservedModels,
} from "@decaf-ts/decorator-validation";
import { HTML5DateFormat, HTML5InputTypes, UIKeys } from "./constants";
import { InternalError } from "@decaf-ts/db-decorators";
import { FieldProperties, FieldValue, UIFunctionLike } from "./types";
import { Constructor, DecorationKeys, Metadata } from "@decaf-ts/decoration";

/**
 *
 * Type guard that verifies if a provided UI function-like value is a class constructor.
 */
export const isClassConstructor = <C>(
  fn: UIFunctionLike | Constructor<C>
): fn is Constructor<C> => {
  return typeof fn === "function" && /^class\s/.test(String(fn));
};

/**
 * Derives the metadata key for a UI attribute on a decorated property.
 *
 * @param prop - Property name decorated on the UI model.
 * @param key - Attribute identifier stored under the property metadata.
 * @returns Fully qualified metadata key scoped to `UIKeys.REFLECT`.
 */
export function getUIAttributeKey(prop: string, key: string) {
  return Metadata.key(UIKeys.REFLECT, DecorationKeys.PROPERTIES, prop, key);
}

/**
 * @description Parses a date value into a `Date`, keeping date-only strings in local time.
 * @summary A date-only `yyyy-MM-dd` string is parsed with the HTML5 date format through
 * {@link parseDate} so it yields local midnight of that calendar day instead of the UTC
 * instant `new Date(value)` would produce (which shifts a day in negative-offset time
 * zones). Other strings are parsed with `format` when given, falling back to `new Date`.
 * `Date` and number values keep the `new Date(value)` behaviour.
 * @param {string | Date | number} value - The value to parse.
 * @param {string} [format] - Optional date format used for non-HTML5 date strings.
 * @return {Date} The parsed date.
 * @function parseLocalDateValue
 * @private
 */
function parseLocalDateValue(
  value: string | Date | number,
  format?: string
): Date {
  if (typeof value !== "string") return new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return parseDate(HTML5DateFormat, value) as Date;
  if (format) return parseDate(format, value) as Date;
  return new Date(value);
}

/**
 * @description Formats a value as a date string when the field type is `date`.
 * @summary Returns an empty string for an empty value. Strings are parsed as local dates
 * through {@link parseLocalDateValue} (date-only `yyyy-MM-dd` strings no longer shift a day
 * in negative-offset time zones); `Date` and number inputs keep `new Date(value)`. Non-date
 * types return the value unchanged.
 * @param {any} type - Field type; only `UIKeys.DATE` is formatted.
 * @param {any} value - Value to format.
 * @param {...unknown} args - Optional first argument: date format string (defaults to `yyyy-MM-dd`).
 * @return {FieldValue} The formatted date string, or the original value for other types.
 * @function formatByType
 * @memberOf module:ui-decorators
 */
export function formatByType(
  type: any,
  value: any,
  ...args: unknown[]
): FieldValue {
  if (type === UIKeys.DATE) {
    if (!value) return "";
    const format: string = (args.shift() as string) || HTML5DateFormat;
    return formatDate(parseLocalDateValue(value, format), format);
  }
  return value;
}

/**
 * @description Parses a raw control value into the type the validators expect.
 * @summary Converts `value` according to `type`: numbers through {@link parseToNumber}, `date`
 * and `month` into a `Date` (using `fieldProps.format` when set), `week` and `time` as escaped
 * strings, arrays joined with commas, objects JSON-stringified, booleans kept and strings
 * HTML-escaped through {@link escapeHtml}. Any other type falls back to the default branch.
 * Blank `date`/`month` values produce no result and throw.
 * @param {string} type - The field type the value is parsed as.
 * @param {FieldValue} value - The raw value read from the control.
 * @param {FieldProperties} fieldProps - Field metadata; `format` selects the date parser.
 * @return {FieldValue} The parsed value.
 * @throws {InternalError} When the parser produces no result for the given type and value.
 * @function parseValueByType
 * @memberOf module:ui-decorators
 */
export function parseValueByType(
  type: string,
  value: FieldValue,
  fieldProps: FieldProperties
): FieldValue {
  let result: FieldValue | undefined = undefined;
  switch (type) {
    case Array.name: {
      const parsed = Array.isArray(value)
        ? value.map((v) =>
            parseValueByType(
              ReservedModels.STRING.name.toLowerCase(),
              v,
              fieldProps
            )
          )
        : [value];
      result = parsed.join(",");
      break;
    }
    case HTML5InputTypes.NUMBER:
      result = parseToNumber(value as string | number);
      break;
    case HTML5InputTypes.DATE:
    case HTML5InputTypes.MONTH: {
      const format: string | undefined = fieldProps.format;
      if (value && `${value}`.trim().length) {
        result =
          typeof value === ReservedModels.NUMBER.name.toLowerCase()
            ? new Date(value as number)
            : value
              ? format
                ? parseDate(format, value as string)
                : parseLocalDateValue(value as string | Date | number)
              : undefined;
      }
      break;
    }
    case HTML5InputTypes.WEEK:
    case HTML5InputTypes.TIME:
      result =
        typeof value === ReservedModels.STRING.name.toLowerCase()
          ? escapeHtml(value as string)
          : value;
      break;
    default:
      result =
        typeof value === ReservedModels.OBJECT.name.toLowerCase()
          ? Array.isArray(value)
            ? value.join(",")
            : JSON.stringify(value)
          : typeof value === ReservedModels.BOOLEAN.name.toLowerCase()
            ? value
            : typeof value === ReservedModels.STRING.name.toLowerCase()
              ? escapeHtml(value as string)
              : result;
  }
  if (typeof result === "undefined") {
    throw new InternalError(
      `Failed to parse value of type ${type} from ${typeof value} - ${value}`
    );
  }
  return result;
}

export function parseToNumber(value: string | number) {
  if (typeof value === "number" && !isNaN(value)) return value;

  const parsed = Number(value);
  if (!isNaN(parsed)) return parsed;

  return undefined;
}

/**
 * Encodes &, <, >, double quotes and single quotes as HTML entities.
 * Use at the render boundary, before inserting data into HTML text or a quoted
 * plain-text attribute. Existing entities are escaped too, so they stay literal.
 *
 * This is output encoding, not an HTML sanitizer: markup becomes visible text.
 * It does not validate URLs or make values safe in scripts, styles, event
 * handlers, unquoted attributes or template source. It needs no browser APIs.
 */
export function escapeHtml(value: string) {
  if (!value) return value;

  const tagsToReplace: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return `${value}`.replace(/[&<>"']/g, (tag) => {
    return tagsToReplace[tag] || tag;
  });
}

/**
 * Decodes exactly one layer of the five entities emitted by {@link escapeHtml}.
 * This restores raw, potentially unsafe text. Do not pass the result to an HTML
 * sink without encoding it again; nested entities are intentionally not decoded.
 */
export function revertHtml(value: string) {
  const tagsToReplace: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
  };

  return `${value}`.replace(/&lt;|&gt;|&amp;|&quot;|&#39;/g, (tag) => {
    return tagsToReplace[tag] || tag;
  });
}

/**
 * @description Serializes a value into a deterministic, bounded key for fallback id generation.
 * @summary Primitives are tagged by type, functions by name, dates by epoch
 * milliseconds, and long strings truncated to 512 characters plus their total
 * length. Arrays preserve order (up to 256 entries); Maps and Sets are tagged
 * distinctly (`m:` and `st:`) and preserve iteration order (up to 128 entries);
 * plain object own enumerable keys are sorted (up to 256 keys). Truncated
 * collections append `|len:<total>` so differing tail sizes stay distinguishable.
 * Objects are tracked in `state.seen` and revisited nodes emit `#<index>`
 * references, making cycles and shared DAG nodes deterministic and safe. Only
 * own data descriptors are read: accessor properties are skipped (`!`) without
 * invoking getters, and array holes emit `h`. Serialization is bounded to depth
 * 24, 512 visited nodes, and 8192 characters; content beyond any bound collapses
 * to `~`.
 *
 * @param {unknown} value - Value to serialize.
 * @param {{ seen: Map<object, number>, nodes: number, chars: number }} [state] -
 * Shared traversal state tracking seen objects, visited node count, and emitted characters.
 * @param {number} [depth=0] - Current nesting depth, compared against the depth bound.
 * @returns {string} A deterministic serialization of the value, or `~` when a bound is exceeded.
 * @function renderIdKey
 * @private
 */
function renderIdKey(
  value: unknown,
  state: {
    seen: Map<object, number>;
    nodes: number;
    chars: number;
  } = {
    seen: new Map<object, number>(),
    nodes: 0,
    chars: 0,
  },
  depth: number = 0
): string {
  if (state.chars > 8192) return "~";
  let key: string;
  if (
    value === null ||
    (typeof value !== "object" && typeof value !== "function")
  ) {
    if (typeof value === "string") {
      const capped =
        value.length > 512 ? `${value.slice(0, 512)}:${value.length}` : value;
      key = `s:${JSON.stringify(capped)}`;
    } else {
      key = `${typeof value}:${String(value)}`;
    }
  } else if (typeof value === "function") {
    key = `f:${value.name}`;
  } else if (value instanceof Date) {
    key = `t:${value.getTime()}`;
  } else if (depth >= 24 || state.nodes >= 512) {
    key = "~";
  } else {
    state.nodes++;
    const known = state.seen.get(value as object);
    if (known !== undefined) {
      key = `#${known}`;
    } else {
      state.seen.set(value as object, state.seen.size + 1);
      const object = value as Record<string, unknown>;
      if (Array.isArray(value)) {
        const limit = Math.min(value.length, 256);
        const parts: string[] = [];
        for (let i = 0; i < limit; i++) {
          const descriptor = Object.getOwnPropertyDescriptor(value, i);
          parts.push(
            descriptor && "value" in descriptor
              ? renderIdKey(descriptor.value, state, depth + 1)
              : descriptor
                ? "!"
                : "h"
          );
        }
        key = `[${parts.join(",")}${value.length > limit ? `|len:${value.length}` : ""}]`;
      } else if (value instanceof Map) {
        const parts: string[] = [];
        let count = 0;
        for (const [entryKey, item] of value) {
          if (count >= 128) {
            parts.push(`|len:${value.size}`);
            break;
          }
          count++;
          parts.push(
            `${renderIdKey(entryKey, state, depth + 1)}:${renderIdKey(item, state, depth + 1)}`
          );
        }
        key = `m:${parts.join(",")}`;
      } else if (value instanceof Set) {
        const parts: string[] = [];
        let count = 0;
        for (const item of value) {
          if (count >= 128) {
            parts.push(`|len:${value.size}`);
            break;
          }
          count++;
          parts.push(renderIdKey(item, state, depth + 1));
        }
        key = `st:${parts.join(",")}`;
      } else {
        const keys = Object.keys(object).sort();
        const limit = Math.min(keys.length, 256);
        const parts: string[] = [];
        for (let i = 0; i < limit; i++) {
          const entryKey = keys[i];
          const descriptor = Object.getOwnPropertyDescriptor(object, entryKey);
          const serialized =
            descriptor && "value" in descriptor
              ? renderIdKey(descriptor.value, state, depth + 1)
              : "!";
          parts.push(`${JSON.stringify(entryKey)}:${serialized}`);
        }
        key = `{${parts.join(",")}${keys.length > limit ? `|len:${keys.length}` : ""}}`;
      }
    }
  }
  state.chars += key.length;
  return state.chars > 8192 ? "~" : key;
}

/**
 * @description Computes a deterministic 20-digit decimal hash from two FNV-1a lanes.
 * @summary Runs two independent 32-bit FNV-1a lanes over the input and renders each
 * unsigned result as a zero-padded 10-digit decimal, yielding a 20-digit suffix so
 * fallback renderer ids are stable across renders and do not depend on the clock.
 * This hash serves metadata and renderer id stability only and is
 * non-cryptographic; it must never be used for security purposes.
 *
 * @param {string} input - Serialized model content to hash.
 * @returns {string} The 20-digit decimal hash string (two zero-padded 32-bit lanes).
 * @function renderIdHash
 * @private
 */
function renderIdHash(input: string): string {
  let first = 2166136261;
  let second = 374761393;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 1597334677);
  }
  return `${String(first >>> 0).padStart(10, "0")}${String(second >>> 0).padStart(10, "0")}`;
}

/**
 * @description Builds a deterministic renderer identifier for a model instance.
 * @summary Returns `<constructor.name>-<primaryKey>` when the model declares a
 * primary key and the instance has a non-nullish value for it (including `0`).
 * Otherwise falls back to `<constructor.name>-<hash>` using the bounded
 * {@link renderIdKey} content serialization and two-lane {@link renderIdHash},
 * so equivalent model data produces the same 20-digit decimal suffix without
 * reading the clock. If serialization throws (for example a throwing Proxy trap),
 * returns the deterministic fail-safe `${name}-${renderIdHash("fallback")}`.
 * The hash is non-cryptographic and is not a security boundary.
 *
 * @template M Type extending Model
 * @param {M} model - Model instance to identify.
 * @returns {string} Deterministic renderer id for the model instance.
 * @function generateUIModelID
 * @memberOf module:ui-decorators
 */
export function generateUIModelID<M extends Model>(model: M) {
  const name = model.constructor.name;
  try {
    const pk = Model.pk(model.constructor as Constructor<M>);
    const value = pk && (model as Record<string, any>)[pk as string];
    if (value !== undefined && value !== null) return `${name}-${value}`;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e: unknown) {
    // do nothing;
  }
  try {
    return `${name}-${renderIdHash(renderIdKey(model))}`;
  } catch {
    return `${name}-${renderIdHash("fallback")}`;
  }
}
