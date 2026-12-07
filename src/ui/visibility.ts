import { DecorationKeys, Metadata } from "@decaf-ts/decoration";
import { UIKeys } from "./constants";
import {
  CrudOperationKeys,
  FieldProperties,
  UIVisibilityContext,
  UIVisibilityGate,
  UIVisibilityGateKind,
  UIVisibilityPredicate,
  UIVisibilityProps,
  UIVisibilityResolution,
} from "./types";
import { getUIAttributeKey } from "./utils";

export const PROPERTY_VISIBILITY_GATES_KEY = `${UIKeys.VISIBILITY_GATES}`
  .split(".")
  .pop() as string;

export function visibilityMetadataOwner(target: any): any {
  if (typeof target === "function") return target;
  return target?.constructor ?? target;
}

export function classVisibilityKey(): string {
  return UIKeys.VISIBILITY_GATES;
}

export function propertyVisibilityKey(property: string | symbol): string {
  return Metadata.key(
    UIKeys.REFLECT,
    DecorationKeys.PROPERTIES,
    property.toString(),
    PROPERTY_VISIBILITY_GATES_KEY
  );
}

export function visibilityKey(property?: string | symbol): string {
  return typeof property === "undefined"
    ? classVisibilityKey()
    : propertyVisibilityKey(property);
}

export function getVisibilityGates(
  target: any,
  property?: string | symbol
): UIVisibilityGate[] {
  const owner = visibilityMetadataOwner(target);
  const gates = Metadata.get(owner, visibilityKey(property));
  return Array.isArray(gates) ? [...gates] : [];
}

export function appendVisibilityGates(
  target: any,
  gates: UIVisibilityGate | UIVisibilityGate[],
  property?: string | symbol
): UIVisibilityGate[] {
  const incoming = Array.isArray(gates) ? gates : [gates];
  const owner = visibilityMetadataOwner(target);
  const existing = getVisibilityGates(owner, property);
  const ids = new Set(existing.map((gate) => gate.id));
  const appended = incoming.filter((gate) => {
    if (ids.has(gate.id)) return false;
    ids.add(gate.id);
    return true;
  });
  if (!appended.length) return existing;
  const next = [...existing, ...appended];
  Metadata.set(owner, visibilityKey(property), next);
  return next;
}

export function appendVisibilityGate(
  target: any,
  id: string,
  kind: UIVisibilityGateKind,
  predicate: UIVisibilityPredicate,
  property?: string | symbol
): UIVisibilityGate[] {
  return appendVisibilityGates(target, { id, kind, predicate }, property);
}

export function hasLegacyHidden(
  target: any,
  property: string | symbol
): boolean {
  const owner = visibilityMetadataOwner(target);
  const hidden = Metadata.get(
    owner,
    getUIAttributeKey(property.toString(), UIKeys.HIDDEN)
  );
  return Array.isArray(hidden) && hidden.length > 0;
}

export function getLegacyVisibilityGates(
  target: any,
  property?: string | symbol
): UIVisibilityGate[] {
  if (typeof property === "undefined") return [];
  const owner = visibilityMetadataOwner(target);
  const prop = property.toString();
  const gates: UIVisibilityGate[] = [];

  const hidden = Metadata.get(owner, getUIAttributeKey(prop, UIKeys.HIDDEN)) as
    | CrudOperationKeys[]
    | undefined;
  if (Array.isArray(hidden) && hidden.length) {
    gates.push({
      id: `legacy:${UIKeys.HIDDEN}:${hidden.join(",")}`,
      kind: "hide",
      predicate: (context) =>
        !context.operation || !hidden.includes(context.operation),
    });
  }

  const hideFor = Metadata.get(
    owner,
    getUIAttributeKey(prop, UIKeys.HIDE_FOR)
  ) as string[] | undefined;
  if (Array.isArray(hideFor) && hideFor.length) {
    gates.push({
      id: `legacy:${UIKeys.HIDE_FOR}:${hideFor.join(",")}`,
      kind: "hide",
      predicate: (context) =>
        !hideFor.some((namespace) => context.namespaces.has(namespace)),
    });
  }

  const showFor = Metadata.get(
    owner,
    getUIAttributeKey(prop, UIKeys.SHOW_FOR)
  ) as string[] | undefined;
  if (Array.isArray(showFor) && showFor.length) {
    gates.push({
      id: `legacy:${UIKeys.SHOW_FOR}:${showFor.join(",")}`,
      kind: "show",
      predicate: (context) =>
        showFor.some((namespace) => context.namespaces.has(namespace)),
    });
  }

  const renderIf = Metadata.get(
    owner,
    getUIAttributeKey(prop, UIKeys.RENDER_IF)
  ) as string[] | undefined;
  if (Array.isArray(renderIf) && renderIf.length) {
    gates.push({
      id: `legacy:${UIKeys.RENDER_IF}:${renderIf.join(",")}`,
      kind: "show",
      predicate: (context) =>
        renderIf.some((namespace) => context.namespaces.has(namespace)),
    });
  }

  return gates;
}

export function evaluateVisibilityGate(
  gate: UIVisibilityGate,
  context: UIVisibilityContext
): boolean {
  try {
    return !!gate.predicate(context);
  } catch (error: unknown) {
    console.warn(
      `UI visibility gate "${gate.id}" failed to evaluate; assuming hidden.`,
      error
    );
    return false;
  }
}

export function areVisibilityGatesSatisfied(
  gates: UIVisibilityGate[],
  context: UIVisibilityContext
): boolean {
  return gates.every((gate) => evaluateVisibilityGate(gate, context));
}

const FEATURE_FLAG_GATE_ID = /^(?:featureFlag|feature-flags):/;

export function isFeatureFlagGate(gate: UIVisibilityGate): boolean {
  return FEATURE_FLAG_GATE_ID.test(gate.id);
}

export function resolveVisibility(
  gates: UIVisibilityGate[],
  context: UIVisibilityContext
): UIVisibilityResolution {
  let renderSatisfied = true;
  let hideSatisfied = true;
  for (const gate of gates) {
    const satisfied = evaluateVisibilityGate(gate, context);
    if (gate.kind === "hide" && !isFeatureFlagGate(gate)) {
      hideSatisfied = hideSatisfied && satisfied;
    } else {
      renderSatisfied = renderSatisfied && satisfied;
    }
  }
  return {
    renderSatisfied,
    hideSatisfied,
    visible: renderSatisfied && hideSatisfied,
  };
}

export function resolveTargetVisibility(
  target: any,
  property: string | symbol | undefined,
  context: UIVisibilityContext
): UIVisibilityResolution {
  const gates = [
    ...getLegacyVisibilityGates(target, property),
    ...getVisibilityGates(target, property),
  ];
  return resolveVisibility(gates, context);
}

export function evaluateVisibility(
  target: any,
  property: string | symbol | undefined,
  context: UIVisibilityContext
): boolean {
  return resolveTargetVisibility(target, property, context).visible;
}

/**
 * @description Resolves an authored `props.hidden` value to a boolean once.
 * @summary Contract v2 translation from deprecated authored metadata to the
 * single visibility decision. The engine calls this exactly once per render
 * pass; UI consumers never re-evaluate the authored value (and never call an
 * authored mapper function). A throwing mapper resolves to hidden here, so no
 * consumer needs a try/catch around visibility.
 *
 * @param {unknown} value - The authored `props.hidden` value (boolean, CRUD
 * operation array, string, mapper function, or undefined).
 * @param {UIVisibilityContext} context - The full render context, including the
 * active operation and namespaces.
 * @returns {boolean} `true` when the authored value hides the definition.
 *
 * @function resolveAuthoredHidden
 * @memberOf module:ui-decorators
 */
export function resolveAuthoredHidden(
  value: FieldProperties["hidden"] | unknown,
  context: UIVisibilityContext
): boolean {
  if (value === true) return true;
  if (!value) return false;
  if (Array.isArray(value)) {
    const operation = context.operation;
    return typeof operation === "undefined"
      ? false
      : (value as string[]).includes(operation);
  }
  if (typeof value === "string") return value === context.operation;
  if (typeof value === "function") {
    try {
      return Boolean((value as (ctx: unknown) => boolean)(context));
    } catch (error: unknown) {
      console.warn(
        "UI authored hidden mapper failed to evaluate; assuming hidden.",
        error
      );
      return true;
    }
  }
  return false;
}

/**
 * @description Builds the single contract-v2 visibility payload.
 * @summary Combines a gate {@link UIVisibilityResolution} with the already
 * resolved authored `hidden` decision. The result is the only visibility key a
 * UI consumer may read: `props.visibility.hidden`.
 *
 * @param {UIVisibilityResolution} resolution - The gate resolution for this
 * render context.
 * @param {boolean} [authoredHidden=false] - The authored `hidden` decision
 * already resolved by {@link resolveAuthoredHidden}.
 * @returns {UIVisibilityProps} The resolved visibility payload.
 *
 * @function resolveVisibilityProps
 * @memberOf module:ui-decorators
 */
export function resolveVisibilityProps(
  resolution: UIVisibilityResolution,
  authoredHidden: boolean = false
): UIVisibilityProps {
  return { hidden: !resolution.hideSatisfied || authoredHidden };
}
