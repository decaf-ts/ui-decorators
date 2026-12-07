/**
 * @module ui-decorators/tests/unit/ui-visibility-types
 * @summary Compile-time guarantees for the contract-v2 visibility types.
 *
 * These assertions are enforced by a real `tsc --noEmit` run driven from
 * `ui-visibility-typecheck.test.ts` (the normal jest transform is
 * `isolatedModules`, so it cannot enforce them on its own):
 *
 * - `UIVisibilityProps['hidden']` is exactly `boolean` (not a union with the
 *   legacy operation array / string / mapper shapes);
 * - engine output (`ResolvedFieldDefinition`) requires `props.visibility`;
 * - assigning an operation string or array to `visibility.hidden` is a type
 *   error, so the consumer contract cannot silently widen back to a union.
 *
 * If the source widens `hidden` or drops the required `visibility` on engine
 * output, the corresponding real type error disappears and the `@ts-expect-error`
 * directive becomes unused — which is itself a compile error.
 */
import { it } from "@decaf-ts/for-testing";
import {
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

describe("contract v2 type-level guarantees", () => {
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
});
