/**
 * @module ui-decorators/tests/unit/plugin/session-activity.test
 * @summary Unit coverage for the additive `session-activity` contribution kind
 * (SAA-4362, DECAF-895): the kind literal, the item-status vocabulary, the
 * non-base kind definition at the current plugin API version, and the open
 * contribution envelope shape a contributor publishes.
 */

import { it } from "@decaf-ts/for-testing";
import {
  createContributionKindRegistry,
  PLUGIN_API_VERSION,
  SESSION_ACTIVITY_ITEM_STATUSES,
  SESSION_ACTIVITY_KIND,
  sessionActivityKindDefinition,
} from "../../../src/plugin";
import type {
  SessionActivityContribution,
  SessionActivityItem,
} from "../../../src/plugin";

const sampleItem: SessionActivityItem = {
  id: "job-1",
  status: "running",
  text: "Indexing workspace",
  detail: "step 2 of 5",
  time: 1_700_000_000_000,
  weight: 2,
};

const sampleContribution: SessionActivityContribution = {
  kind: SESSION_ACTIVITY_KIND,
  id: "workspace-index",
  pluginId: "acme.indexer",
  title: "Workspace indexing",
  order: 120,
  data: {
    sessionId: "session-1",
    items: [sampleItem],
  },
};

describe("session-activity kind", () => {
  it("uses the stable `session-activity` discriminator", () => {
    expect(SESSION_ACTIVITY_KIND).toBe("session-activity");
  });

  it("declares the mirrored session-panel status vocabulary", () => {
    expect([...SESSION_ACTIVITY_ITEM_STATUSES]).toEqual([
      "attention",
      "running",
      "waiting",
      "done",
      "failed",
      "canceled",
      "inactive",
    ]);
    expect(new Set(SESSION_ACTIVITY_ITEM_STATUSES).size).toBe(
      SESSION_ACTIVITY_ITEM_STATUSES.length,
    );
    expect(SESSION_ACTIVITY_ITEM_STATUSES).toContain("running");
    expect(SESSION_ACTIVITY_ITEM_STATUSES).toContain("done");
  });
});

describe("sessionActivityKindDefinition", () => {
  it("is a non-base kind at the current plugin API version", () => {
    const definition = sessionActivityKindDefinition();

    expect(definition.kind).toBe(SESSION_ACTIVITY_KIND);
    expect(definition.base).toBe(false);
    expect(definition.version).toBe(PLUGIN_API_VERSION);
    expect(PLUGIN_API_VERSION).toBe(2);
    expect(typeof definition.description).toBe("string");
    expect(definition.description?.length).toBeGreaterThan(0);
  });

  it("registers into an open kind registry without adding a base kind", () => {
    const registry = createContributionKindRegistry();
    expect(registry.has(SESSION_ACTIVITY_KIND)).toBe(false);
    expect(registry.isInert(SESSION_ACTIVITY_KIND)).toBe(true);

    const dispose = registry.register(sessionActivityKindDefinition());

    expect(registry.has(SESSION_ACTIVITY_KIND)).toBe(true);
    expect(registry.isInert(SESSION_ACTIVITY_KIND)).toBe(false);
    expect(registry.resolve(SESSION_ACTIVITY_KIND)).toMatchObject({
      kind: SESSION_ACTIVITY_KIND,
      base: false,
    });

    dispose();
    expect(registry.has(SESSION_ACTIVITY_KIND)).toBe(false);
  });
});

describe("session-activity contribution envelope", () => {
  it("carries the open Contribution envelope fields and typed payload", () => {
    expect(sampleContribution).toMatchObject({
      kind: "session-activity",
      id: "workspace-index",
      pluginId: "acme.indexer",
      title: "Workspace indexing",
      order: 120,
    });
    expect(sampleContribution.data.sessionId).toBe("session-1");
    expect(sampleContribution.data.items).toHaveLength(1);
    expect(sampleContribution.data.items[0]).toEqual(sampleItem);
  });

  it("partitions as a known contribution only once the kind is registered", () => {
    const registry = createContributionKindRegistry();

    expect(registry.partition([sampleContribution])).toEqual({
      known: [],
      inert: [sampleContribution],
    });

    const dispose = registry.register(sessionActivityKindDefinition());
    const partition = registry.partition([sampleContribution]);
    expect(partition.known).toEqual([sampleContribution]);
    expect(partition.inert).toEqual([]);
    dispose();
  });
});
