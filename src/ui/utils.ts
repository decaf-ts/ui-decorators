import {
  formatDate,
  Model,
  parseDate,
  ReservedModels,
} from "@decaf-ts/decorator-validation";
import { HTML5DateFormat, HTML5InputTypes, UIKeys } from "./constants";
import { InternalError } from "@decaf-ts/db-decorators";
import { FieldProperties, UIFunctionLike } from "./types";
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
 * @function formatByType
 *
 * @memberOf module:ui-decorators
 */
export function formatByType(
  type: any,
  value: any,
  ...args: unknown[]
): FieldProperties["value"] {
  if (type === UIKeys.DATE) {
    if (!value) return "";
    const format: string = (args.shift() as string) || HTML5DateFormat;
    return formatDate(new Date(value), format);
  }
  return value;
}

export function parseValueByType(
  type: string,
  value: FieldProperties["value"],
  fieldProps: FieldProperties
): FieldProperties["value"] {
  let result: FieldProperties["value"] | undefined = undefined;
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
    case HTML5InputTypes.DATE: {
      const format: string | undefined = fieldProps.format;
      if (value && `${value}`.trim().length) {
        result =
          typeof value === ReservedModels.NUMBER.name.toLowerCase()
            ? new Date(value as number)
            : value
              ? format
                ? parseDate(format, value as string)
                : new Date(value as string | number | Date)
              : undefined;
      }
      break;
    }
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

export function generateUIModelID<M extends Model>(model: M) {
  let id: string | number | bigint = Date.now();
  try {
    const pk = Model.pk(model.constructor as Constructor<M>);
    if (pk)
      id = model[
        Model.pk(model.constructor as Constructor<M>) as keyof typeof model
      ] as string | number;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e: unknown) {
    // do nothing;
  }
  const name = model.constructor.name;
  return `${name}-${id}`;
}
