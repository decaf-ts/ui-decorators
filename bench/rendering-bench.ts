import "reflect-metadata";
import { performance } from "node:perf_hooks";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { Model } from "@decaf-ts/decorator-validation";
import { FieldDefinition, RenderingEngine } from "../src";
import {
  BenchNestedModel,
  createModel10,
  createModel50,
  createNestedModel,
} from "./fixtures";

const scriptDir = path.dirname(path.resolve(process.argv[1]));
const packageRoot = path.resolve(scriptDir, "..");
const baselinePath = path.join(
  packageRoot,
  "tests",
  "fixtures",
  "bench",
  "rendering-baseline.json"
);

const args = new Set(process.argv.slice(2));
const updateBaseline = args.has("--update-baseline");
const checkBaseline = args.has("--check");

class BenchRenderingEngine extends RenderingEngine<void> {
  constructor() {
    super("bench");
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  build<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {}
  ): FieldDefinition<void> {
    return this.toFieldDefinition(model, globalProps) as FieldDefinition<void>;
  }

  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown> = {}
  ): FieldDefinition<void> {
    return this.build(model, globalProps);
  }
}

function percentile(sorted: number[], pct: number): number {
  if (!sorted.length) return 0;
  const rank = Math.round((pct / 100) * (sorted.length - 1));
  return sorted[rank];
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function summarize(
  iterations: number,
  warmup: number,
  samples: number[],
  batch: number
) {
  const sorted = [...samples].sort((a, b) => a - b);
  const totalMs = samples.reduce((sum, value) => sum + value, 0);
  const totalSec = totalMs / 1000;
  const operations = iterations * batch;
  return {
    iterations,
    warmup,
    batch,
    operations,
    totalMs: round(totalMs, 3),
    opsPerSec: totalSec > 0 ? round(operations / totalSec, 1) : 0,
    p50Ms: round(percentile(sorted, 50), 5),
    p95Ms: round(percentile(sorted, 95), 5),
    p99Ms: round(percentile(sorted, 99), 5),
    meanMs: round(samples.length ? totalMs / samples.length : 0, 5),
    minMs: round(sorted[0] ?? 0, 5),
    maxMs: round(sorted[sorted.length - 1] ?? 0, 5),
  };
}

function measure(
  iterations: number,
  warmup: number,
  fn: (index: number) => void,
  batch: number = 1
) {
  for (let index = 0; index < warmup; index += 1) {
    for (let inner = 0; inner < batch; inner += 1) fn(index);
  }
  const samples: number[] = [];
  for (let index = 0; index < iterations; index += 1) {
    const start = performance.now();
    for (let inner = 0; inner < batch; inner += 1) fn(index);
    samples.push(performance.now() - start);
  }
  return summarize(iterations, warmup, samples, batch);
}

function cloneValue(value: any): any {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) return value.map(cloneValue);
  const copy: Record<string, any> = {};
  for (const [key, entry] of Object.entries(value)) {
    copy[key] =
      typeof entry === "function" ? entry : cloneValue(entry);
  }
  return copy;
}

function readPath(model: any, keyPath: string): any {
  return keyPath.split(".").reduce((acc, part) => {
    if (acc === undefined || acc === null) return undefined;
    return acc[part];
  }, model);
}

function materialize(template: any, model: any): any {
  const copy = cloneValue(template);
  const refresh = (node: any) => {
    if (!node || typeof node !== "object") return;
    const props = node.props;
    if (props && typeof props === "object") {
      const name = typeof props.name === "string" ? props.name : undefined;
      const childOf =
        typeof props.childOf === "string" ? props.childOf : undefined;
      const propertyPath =
        typeof props.path === "string"
          ? props.path
          : name
            ? [childOf, name].filter(Boolean).join(".")
            : undefined;
      if (propertyPath) {
        const value = readPath(model, propertyPath);
        if (value !== undefined) props.value = value;
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) refresh(child);
    }
  };
  refresh(copy);
  return copy;
}

function hashString(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33) ^ value.charCodeAt(index);
  }
  return (hash >>> 0).toString(16);
}

function visibilityIsResolved(definition: any): boolean {
  if (!definition || typeof definition !== "object") return true;
  const hidden = definition.props?.visibility?.hidden;
  if (definition.props && typeof hidden !== "boolean") return false;
  return (definition.children || []).every(visibilityIsResolved);
}

const BUNDLE_MEASUREMENT = {
  method: "runtime-bytes-without-sourcemaps",
  version: 1,
  excludes: [
    "//# sourceMappingURL= comment lines (inline data URLs and external map references)",
    "*.map files",
  ],
} as const;

const SOURCE_MAPPING_URL_LINE =
  /^[ \t]*\/\/[#@][ \t]*sourceMappingURL=[^\r\n]*(?:\r?\n|$)/gm;

function stripSourceMappingUrls(content: string): string {
  return content.replace(SOURCE_MAPPING_URL_LINE, "");
}

function readRuntimeContent(fullPath: string): Buffer {
  const raw = readFileSync(fullPath);
  if (!/\.(?:[cm]?js|jsx)$/i.test(fullPath)) return raw;
  return Buffer.from(stripSourceMappingUrls(raw.toString("utf8")), "utf8");
}

function sourceMapMeasurementIsIndependent(): boolean {
  const probe = "export const value = 1;\n";
  const inlineMap = Buffer.from('{"version":3}').toString("base64");
  return (
    stripSourceMappingUrls(
      `${probe}//# sourceMappingURL=data:application/json;base64,${inlineMap}\n`
    ) === probe &&
    stripSourceMappingUrls(
      `${probe}//# sourceMappingURL=Rendering.js.map`
    ) === probe
  );
}

function bundleMeasurementMatches(value: any): boolean {
  return (
    value?.method === BUNDLE_MEASUREMENT.method &&
    value?.version === BUNDLE_MEASUREMENT.version &&
    Array.isArray(value?.excludes) &&
    value.excludes.length === BUNDLE_MEASUREMENT.excludes.length &&
    BUNDLE_MEASUREMENT.excludes.every(
      (entry, index) => value.excludes[index] === entry
    )
  );
}

function directoryRuntimeBytes(root: string, relativePath: string) {
  const fullPath = path.join(root, relativePath);
  if (!existsSync(fullPath)) return 0;
  let total = 0;
  for (const entry of readdirSync(fullPath, { withFileTypes: true })) {
    const entryPath = path.join(fullPath, entry.name);
    if (entry.isDirectory()) {
      total += directoryRuntimeBytes(root, path.relative(root, entryPath));
    } else if (!entry.name.endsWith(".map")) {
      total += readRuntimeContent(entryPath).length;
    }
  }
  return total;
}

function bundleSizes(root: string, artifacts: string[]) {
  const sizes: Record<string, number | { bytes: number; gzipBytes: number }> = {};
  for (const relativePath of artifacts) {
    const fullPath = path.join(root, relativePath);
    if (!existsSync(fullPath)) continue;
    if (statSync(fullPath).isDirectory()) {
      sizes[relativePath] = directoryRuntimeBytes(root, relativePath);
      continue;
    }
    const content = readRuntimeContent(fullPath);
    const bytes = content.length;
    const gzipBytes = gzipSync(content, { level: 9 }).length;
    sizes[relativePath] = { bytes, gzipBytes };
  }
  return sizes;
}

function bundleBytes(
  size: number | { bytes: number; gzipBytes: number }
): number {
  return typeof size === "number" ? size : size.bytes;
}

function environment() {
  return {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    cpu: process.env.BENCH_CPU || "unknown",
    generatedAt: new Date().toISOString(),
  };
}

function main(): void {
  const engine = new BenchRenderingEngine();
  const globals = { operation: "create" };

  const model10 = createModel10();
  const model50 = createModel50();
  const nested = createNestedModel();

  const definition10 = engine.build(model10, globals);
  const definition50 = engine.build(model50, globals);
  const definitionNested = engine.build(nested, globals);

  const selfChecks: Record<string, boolean> = {
    "definitionBuild.10.children": definition10.children?.length === 10,
    "definitionBuild.50.children": definition50.children?.length === 50,
    "definitionBuild.nested.children":
      (definitionNested.children?.length ?? 0) >= 7,
    "definitionBuild.10.tag": definition10.tag === "bench-form",
    "definitionBuild.10.visibility": visibilityIsResolved(definition10),
    "definitionBuild.50.visibility": visibilityIsResolved(definition50),
    "definitionBuild.nested.visibility": visibilityIsResolved(definitionNested),
    "bundleSizes.sourceMapIndependent": sourceMapMeasurementIsIndependent(),
  };

  const idA = engine.build(model10, globals).rendererId;
  const idB = engine.build(model10, globals).rendererId;
  const deterministicIds = {
    withPk: Boolean(idA) && idA === idB,
    sample: idA ?? null,
  };

  const workloads: Record<string, ReturnType<typeof summarize>> = {};

  workloads["definitionBuild.10"] = measure(
    200,
    30,
    () => engine.build(model10, globals)
  );
  workloads["definitionBuild.50"] = measure(
    100,
    20,
    () => engine.build(model50, globals)
  );
  workloads["definitionBuild.nested"] = measure(
    150,
    20,
    () => engine.build(nested, globals)
  );

  workloads["repeatRender.10"] = measure(
    40,
    8,
    () => engine.render(model10, globals),
    20
  );
  workloads["repeatRender.50"] = measure(
    30,
    6,
    () => engine.render(model50, globals),
    10
  );
  workloads["repeatRender.nested"] = measure(
    30,
    6,
    () => engine.render(nested, globals),
    10
  );

  const templates = {
    10: engine.build(model10, globals),
    50: engine.build(model50, globals),
    nested: engine.build(nested, globals),
  };

  workloads["memoizedBuild.10"] = measure(
    200,
    30,
    () => materialize(templates[10], model10)
  );
  workloads["memoizedBuild.50"] = measure(
    100,
    20,
    () => materialize(templates[50], model50)
  );
  workloads["memoizedBuild.nested"] = measure(
    150,
    20,
    () => materialize(templates.nested, nested)
  );

  const ratios = {
    "uncachedOverMemoized.10": round(
      workloads["definitionBuild.10"].p50Ms /
        workloads["memoizedBuild.10"].p50Ms,
      3
    ),
    "uncachedOverMemoized.50": round(
      workloads["definitionBuild.50"].p50Ms /
        workloads["memoizedBuild.50"].p50Ms,
      3
    ),
    "uncachedOverMemoized.nested": round(
      workloads["definitionBuild.nested"].p50Ms /
        workloads["memoizedBuild.nested"].p50Ms,
      3
    ),
  };

  const bundleSizesResult = bundleSizes(packageRoot, [
    "lib/cjs/ui/Rendering.cjs",
    "lib/esm/ui/Rendering.js",
    "lib/cjs",
    "lib/esm",
  ]);

  const budgets = {
    latencyRegressionRatio: 1.5,
    bundleGrowthRatio: 1.05,
    memoizationExpectedMinRatio: 1.2,
  };

  const payload = {
    schemaVersion: "rendering-bench@1",
    issue: "SAA-5403",
    module: "@decaf-ts/ui-decorators",
    engine: "ui-decorators:base-rendering-engine",
    environment: environment(),
    budgets,
    bundleMeasurement: BUNDLE_MEASUREMENT,
    selfChecks,
    deterministicIds,
    workloads,
    ratios,
    bundleSizes: bundleSizesResult,
    sourceRevision: {
      modelHash: hashString(
        JSON.stringify(
          Object.keys(definition10.props || {}).sort().concat(
            (definition10.children || []).map(
              (child: any) => child.props?.name
            )
          )
        )
      ),
      nestedModelHash: hashString(
        JSON.stringify(
          (definitionNested.children || []).map(
            (child: any) => child.props?.name
          )
        )
      ),
      benchModel50: BenchNestedModel.name,
    },
  };

  const selfCheckPassed = Object.values(selfChecks).every(Boolean);
  if (!selfCheckPassed) {
    console.error("rendering benchmark self-check failed", selfChecks);
    process.exitCode = 1;
    return;
  }

  if (updateBaseline) {
    writeFileSync(baselinePath, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(`updated baseline ${path.relative(packageRoot, baselinePath)}`);
  }

  if (checkBaseline) {
    if (!existsSync(baselinePath)) {
      console.error(
        `missing baseline ${path.relative(packageRoot, baselinePath)}; run bench:rendering:update`
      );
      process.exitCode = 1;
      return;
    }
    const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
    const failures: string[] = [];
    const { latencyRegressionRatio, bundleGrowthRatio } =
      baseline.budgets || budgets;
    for (const [key, current] of Object.entries(workloads)) {
      const reference = baseline.workloads?.[key];
      if (!reference) continue;
      if (current.p50Ms <= 0 || reference.p50Ms <= 0) continue;
      const ratio = current.p50Ms / reference.p50Ms;
      if (ratio > latencyRegressionRatio) {
        failures.push(
          `${key}: p50 ${current.p50Ms}ms is ${ratio.toFixed(2)}x baseline ${reference.p50Ms}ms (limit ${latencyRegressionRatio}x)`
        );
      }
    }
    for (const [artifact, size] of Object.entries(bundleSizesResult)) {
      const reference = baseline.bundleSizes?.[artifact];
      if (!reference) continue;
      const currentBytes = bundleBytes(size);
      const referenceBytes = bundleBytes(reference);
      const ratio = currentBytes / referenceBytes;
      if (ratio > bundleGrowthRatio) {
        failures.push(
          `${artifact}: ${currentBytes} bytes is ${ratio.toFixed(3)}x baseline ${referenceBytes} (limit ${bundleGrowthRatio}x)`
        );
      }
    }
    if (baseline.deterministicIds?.withPk && !deterministicIds.withPk) {
      failures.push("deterministicIds.withPk regressed from true to false");
    }
    if (!bundleMeasurementMatches(baseline.bundleMeasurement)) {
      failures.push(
        `baseline bundle measurement contract is missing or stale (expected ${BUNDLE_MEASUREMENT.method}@${BUNDLE_MEASUREMENT.version}); run bench:rendering:update`
      );
    }
    if (failures.length) {
      console.error("rendering benchmark regression check failed:");
      for (const failure of failures) console.error(` - ${failure}`);
      process.exitCode = 1;
      return;
    }
    console.log(
      `rendering benchmark check passed (${Object.keys(workloads).length} workloads, ${Object.keys(bundleSizesResult).length} bundles)`
    );
  }

  console.log(
    JSON.stringify(
      {
        module: payload.module,
        engine: payload.engine,
        bundleMeasurement: BUNDLE_MEASUREMENT,
        selfChecks,
        deterministicIds,
        ratios,
        workloads: Object.fromEntries(
          Object.entries(workloads).map(([key, value]) => [
            key,
            {
              p50Ms: value.p50Ms,
              p95Ms: value.p95Ms,
              opsPerSec: value.opsPerSec,
            },
          ])
        ),
        bundleSizes: bundleSizesResult,
      },
      null,
      2
    )
  );
}

main();
