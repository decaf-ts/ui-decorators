/**
 * @module ui-decorators/tests/unit/ui-visibility-typecheck
 * @summary Runs a real `tsc --noEmit` over
 * `tests/unit/ui-visibility-types.test.ts`.
 *
 * `ts-jest` transpiles with `isolatedModules`, so the type-only assertions in
 * that file are not enforced by the normal jest run. This test invokes the
 * TypeScript compiler directly: a widened `visibility.hidden` union, a dropped
 * required `props.visibility`, or any `@ts-expect-error` that no longer errors
 * fails the compile (and therefore this test).
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { it } from "@decaf-ts/for-testing";

it("passes a scoped tsc type-check of the contract v2 type assertions", () => {
  const packageRoot = resolve(__dirname, "..", "..");
  const tsc = resolve(packageRoot, "node_modules", "typescript", "bin", "tsc");
  const config = resolve(__dirname, "tsconfig.types.json");

  expect(existsSync(tsc)).toBe(true);
  expect(existsSync(config)).toBe(true);

  try {
    execFileSync(process.execPath, [tsc, "--noEmit", "-p", config], {
      cwd: packageRoot,
      stdio: "pipe",
    });
  } catch (error: unknown) {
    const failure = error as { stdout?: Buffer; stderr?: Buffer };
    const output = `${failure.stdout?.toString() ?? ""}${failure.stderr?.toString() ?? ""}`;
    throw new Error(
      `Type-level visibility contract assertions failed:\n${output}`,
      { cause: error }
    );
  }
});
