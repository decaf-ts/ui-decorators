/**
 * @module ui-decorators/tests/unit/ui-visibility-types
 * @summary Compile-time guarantees for the visibility types.
 *
 * These assertions are enforced by a real `tsc --noEmit` run driven from
 * `ui-visibility-typecheck.test.ts` (the normal jest transform is
 * `isolatedModules`, so it cannot enforce them on its own):
 *
 * - `UIVisibilityProps['hidden']` is exactly `boolean` (not a union with the
 *   authored operation array / string / mapper shapes);
 * - engine output (`ResolvedFieldDefinition`) requires `props.visibility` on
 *   the root and on every child;
 * - assigning an operation string or array to `visibility.hidden` is a type
 *   error, so the consumer contract cannot silently widen back to a union;
 * - the deprecated `hideSatisfied` mirror is gone from both definition levels.
 *
 * If the source widens `hidden` or drops the required `visibility` on engine
 * output, the corresponding real type error disappears and the `@ts-expect-error`
 * directive becomes unused — which is itself a compile error.
 */
import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  FieldProperties,
  ResolvedFieldDefinition,
  UIVisibilityProps,
} from "../../src";

type Equals<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2
    ? true
    : false;

type EngineDefinition = ResolvedFieldDefinition<Record<string, unknown>>;
type EngineProps = Record<string, unknown> &
  FieldProperties & { visibility: UIVisibilityProps };

function engineProps(
  visibility: UIVisibilityProps,
  extra: Partial<FieldProperties> = {}
): EngineProps {
  return {
    name: "field",
    path: "field",
    type: "text",
    value: "",
    ...extra,
    visibility,
  };
}

function bareProps(): Record<string, unknown> & FieldProperties {
  return { name: "field", path: "field", type: "text", value: "" };
}

describe("type-level guarantees", () => {
  it("types UIVisibilityProps.hidden as exactly boolean", () => {
    const exactlyBoolean: Equals<UIVisibilityProps["hidden"], boolean> = true;
    expect(exactlyBoolean).toBe(true);
  });

  it("types resolved engine output visibility.hidden as boolean", () => {
    const exactlyBoolean: Equals<
      EngineDefinition["props"]["visibility"]["hidden"],
      boolean
    > = true;
    expect(exactlyBoolean).toBe(true);
  });

  it("requires props.visibility on engine output", () => {
    const complete: EngineDefinition = {
      tag: "input",
      props: engineProps({ hidden: false }),
    };
    const hidden: boolean = complete.props.visibility.hidden;
    expect(hidden).toBe(false);

    const missingVisibility: EngineDefinition = {
      tag: "input",
      // @ts-expect-error - engine output requires props.visibility
      props: bareProps(),
    };
    expect(missingVisibility.tag).toBe("input");
  });

  it("rejects an operation string or array assigned to visibility.hidden", () => {
    const booleanHidden: UIVisibilityProps = { hidden: true };
    expect(booleanHidden.hidden).toBe(true);

    // @ts-expect-error - visibility.hidden is boolean, not an operation string
    const stringHidden: UIVisibilityProps = { hidden: "read" };

    // @ts-expect-error - visibility.hidden is boolean, not an operation array
    const arrayHidden: UIVisibilityProps = { hidden: ["read"] };

    expect(stringHidden).toBeDefined();
    expect(arrayHidden).toBeDefined();
  });

  it("rejects a widened union hidden on engine output", () => {
    const widened: EngineDefinition = {
      tag: "input",
      props: engineProps({
        // @ts-expect-error - engine output visibility.hidden must stay boolean
        hidden: ["create", "read"],
      }),
    };
    expect(widened.tag).toBe("input");
  });

  it("requires every resolved child to carry props.visibility", () => {
    const child: EngineDefinition = {
      tag: "input",
      props: engineProps({ hidden: true }),
    };
    const parent: EngineDefinition = {
      tag: "form",
      props: engineProps({ hidden: false }),
      children: [child],
    };
    const childHidden: boolean = parent.children![0].props.visibility.hidden;
    expect(childHidden).toBe(true);

    const missingChildVisibility: EngineDefinition = {
      tag: "form",
      props: engineProps({ hidden: false }),
      children: [
        {
          tag: "input",
          // @ts-expect-error - resolved children require props.visibility
          props: bareProps(),
        },
      ],
    };
    expect(missingChildVisibility.children).toHaveLength(1);
  });

  it("no longer exposes the deprecated hideSatisfied mirror", () => {
    const definition: FieldDefinition<Record<string, unknown>> = {
      tag: "input",
      props: { name: "field", path: "field", type: "text", value: "" },
    };
    // @ts-expect-error - interface removed FieldDefinition.hideSatisfied
    definition.hideSatisfied = true;

    const props: FieldProperties = {
      name: "field",
      path: "field",
      type: "text",
      value: "",
    };
    // @ts-expect-error - interface removed FieldProperties.hideSatisfied
    props.hideSatisfied = true;

    expect(definition.tag).toBe("input");
    expect(props.name).toBe("field");
  });

  it("types resolved children recursively", () => {
    const leaf: EngineDefinition = {
      tag: "input",
      props: engineProps({ hidden: false }),
    };
    const middle: EngineDefinition = {
      tag: "fieldset",
      props: engineProps({ hidden: false }),
      children: [leaf],
    };
    const root: EngineDefinition = {
      tag: "form",
      props: engineProps({ hidden: false }),
      children: [middle],
    };
    const leafHidden: boolean =
      root.children![0].children![0].props.visibility.hidden;
    expect(leafHidden).toBe(false);
  });
});
