/**
 * @module ui-decorators/tests/unit/ui-visibility-contract
 * @summary Contract-v2 shared fixture driver. Builds one model per fixture
 * scenario from the declared `classGates`, property `decorators` and
 * `authoredHidden` value, then asserts every `scenario x context` row against
 * the rendering engine's `renderSatisfied` / `props.visibility.hidden`.
 *
 * The fixture is the single shared source of truth for every Decaf UI package
 * (producer here, consumer in `for-angular`). This test also enforces the drift
 * gate: the on-disk byte hash must equal `UI_VISIBILITY_CONTRACT_FIXTURE_HASH`
 * and `contractVersion` must equal `UI_VISIBILITY_CONTRACT_VERSION`.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { it } from "@decaf-ts/for-testing";
import {
  FieldDefinition,
  hideFor,
  hideOn,
  hidden,
  RenderingEngine,
  showFor,
  UI_VISIBILITY_CONTRACT_FIXTURE_HASH,
  UI_VISIBILITY_CONTRACT_FIXTURE_PATH,
  UI_VISIBILITY_CONTRACT_VERSION,
  uielement,
  uimodel,
  visibleIf,
  UIVisibilityGateKind,
  UIVisibilityPredicate,
} from "../../src";
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";
import { OperationKeys } from "@decaf-ts/db-decorators";

const PACKAGE_ROOT = resolve(__dirname, "..", "..");
const FIXTURE_ABSOLUTE_PATH = resolve(
  PACKAGE_ROOT,
  UI_VISIBILITY_CONTRACT_FIXTURE_PATH
);

type FixtureContext = {
  id: string;
  operation: string;
  namespaces: string[];
  flags: Record<string, boolean>;
};

type FixtureDecorator = {
  name: string;
  args?: unknown[];
  id?: string;
  kind?: UIVisibilityGateKind;
};

type FixtureScenario = {
  id: string;
  classGates: FixtureDecorator[];
  decorators: FixtureDecorator[];
  authoredHidden?: boolean | string | { kind: "function"; onOperation: string } | null;
  expected: Record<string, { rendered: boolean; hidden: boolean }>;
};

type Fixture = {
  schema: string;
  contractVersion: number;
  fixtureVersion: number;
  contexts: FixtureContext[];
  scenarios: FixtureScenario[];
};

const fixtureBytes = readFileSync(FIXTURE_ABSOLUTE_PATH);
const fixture = JSON.parse(fixtureBytes.toString("utf8")) as Fixture;

class ContractFixtureEngine extends RenderingEngine<void> {
  constructor() {
    super("ui-visibility-contract-fixture");
  }

  render<M extends Model>(
    model: M,
    globalProps: Record<string, unknown>
  ): FieldDefinition<void> {
    return this.toFieldDefinition(model, globalProps);
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }
}

const engine = new ContractFixtureEngine();

function fixturePredicate(spec: FixtureDecorator): UIVisibilityPredicate {
  const arg = spec.args?.[0];
  if (arg === "true") return () => true;
  if (arg === "false") return () => false;
  if (typeof arg === "string" && arg.startsWith("flag:")) {
    const flag = arg.slice("flag:".length);
    return (context) => context.evaluateFlag?.(flag) ?? false;
  }
  throw new Error(
    `Unsupported fixture visibility predicate for gate "${spec.id ?? spec.name}": ${String(arg)}`
  );
}

function applyGate(
  spec: FixtureDecorator,
  target: any,
  property?: string
): void {
  switch (spec.name) {
    case "hidden":
      hidden()(target, property);
      return;
    case "hideOn":
      hideOn(...((spec.args ?? []) as OperationKeys[]))(target, property);
      return;
    case "hideFor":
      hideFor(...((spec.args ?? []) as string[]))(target, property);
      return;
    case "showFor":
      showFor(...((spec.args ?? []) as string[]))(target, property);
      return;
    case "visibleIf":
      visibleIf(fixturePredicate(spec), {
        id: spec.id,
        kind: spec.kind,
      })(target, property);
      return;
    default:
      throw new Error(`Unsupported fixture decorator "${spec.name}"`);
  }
}

function authoredHiddenValue(
  spec: FixtureScenario["authoredHidden"]
): unknown {
  if (spec === null || spec === undefined) return undefined;
  if (typeof spec === "object" && spec.kind === "function") {
    return (context: { operation?: string }) =>
      context?.operation === spec.onOperation;
  }
  return spec;
}

let scenarioModelSeq = 0;

function buildScenarioModel(scenario: FixtureScenario): Model {
  class FixtureScenarioModel extends Model {
    field!: string;

    constructor(arg?: ModelArg<FixtureScenarioModel>) {
      super(arg);
    }
  }

  // Give every scenario a unique model name. Model metadata and the model
  // registry resolve by constructor name, so reusing one name across the
  // sequentially-built fixture models would bleed gates between scenarios.
  scenarioModelSeq += 1;
  Object.defineProperty(FixtureScenarioModel, "name", {
    configurable: true,
    value: `FixtureScenarioModel_${scenarioModelSeq}_${scenario.id}`,
  });

  // Property decorators apply at class-definition time, before class decorators.
  const authored = authoredHiddenValue(scenario.authoredHidden);
  uielement("input", { type: "text", hidden: authored })(
    FixtureScenarioModel.prototype,
    "field"
  );
  for (const decorator of scenario.decorators)
    applyGate(decorator, FixtureScenarioModel.prototype, "field");

  // Class gates apply before the model/uimodel wrappers (bottom-up order).
  for (const gate of scenario.classGates)
    applyGate(gate, FixtureScenarioModel);

  const Wrapped = model()(FixtureScenarioModel) as typeof FixtureScenarioModel;
  uimodel("decaf-crud-form")(Wrapped);

  return new Wrapped({ field: "value" });
}

function renderContext(
  instance: Model,
  context: FixtureContext
): FieldDefinition<void> {
  return engine.render(instance, {
    operation: context.operation,
    namespaces: context.namespaces,
    evaluateFlag: (key: string) => context.flags[key] ?? false,
  });
}

/**
 * Resolves the fixture subject for a scenario. A `classGates` scenario describes
 * the rendered component root; a property-decorator scenario describes the
 * decorated `field` element (which may be omitted when a render gate denies it).
 */
function scenarioSubject(
  scenario: FixtureScenario,
  root: FieldDefinition<void>
): FieldDefinition<void> | undefined {
  if (scenario.classGates.length) return root;
  return root.children?.find((child) => child.props.name === "field");
}

describe("UI visibility contract fixture (contract v2)", () => {
  it("matches the exported fixture hash, path and version (drift gate)", () => {
    const actualHash = createHash("sha256").update(fixtureBytes).digest("hex");
    expect(actualHash).toBe(UI_VISIBILITY_CONTRACT_FIXTURE_HASH);
    expect(fixture.contractVersion).toBe(UI_VISIBILITY_CONTRACT_VERSION);
    expect(UI_VISIBILITY_CONTRACT_FIXTURE_PATH).toBe(
      "tests/contract/ui-visibility.contract.json"
    );
    expect(fixture.schema).toBe("decaf.ui-visibility.contract");
    expect(fixture.contexts).toHaveLength(13);
    expect(fixture.scenarios).toHaveLength(16);
  });

  it("declares an expectation for every scenario x context row", () => {
    for (const scenario of fixture.scenarios) {
      for (const context of fixture.contexts) {
        expect(scenario.expected[context.id]).toBeDefined();
      }
    }
  });

  it.each(fixture.scenarios.map((scenario) => [scenario.id, scenario] as const))(
    "reproduces every context row for scenario %s",
    (_id, scenario) => {
      const instance = buildScenarioModel(scenario);
      for (const context of fixture.contexts) {
        const expected = scenario.expected[context.id];
        const root = renderContext(instance, context);
        const subject = scenarioSubject(scenario, root);
        const rendered = subject
          ? subject.renderSatisfied !== false
          : false;
        const subjectHidden = subject
          ? subject.props.visibility?.hidden === true
          : false;

        expect({
          context: context.id,
          rendered,
          hidden: rendered ? subjectHidden : false,
        }).toEqual({
          context: context.id,
          rendered: expected.rendered,
          hidden: expected.hidden,
        });

        // Contract invariant 1: every returned definition (root and children)
        // carries a boolean `visibility.hidden`.
        expect(typeof root.props.visibility?.hidden).toBe("boolean");
        for (const child of root.children ?? []) {
          expect(typeof child.props.visibility?.hidden).toBe("boolean");
          // Contract invariant 6: the deprecated mirror only mirrors.
          expect(child.props.hideSatisfied).toBe(
            child.props.visibility?.hidden !== true
          );
          expect(child.hideSatisfied).toBe(
            child.props.visibility?.hidden !== true
          );
        }
        if (root.renderSatisfied !== false) {
          expect(root.hideSatisfied).toBe(
            root.props.visibility?.hidden !== true
          );
        }
      }
    }
  );
});
