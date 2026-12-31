/**
 * @module ui-decorators/tests/unit/plugin/message-action.test
 * @summary Unit coverage for the additive `message-action` contribution kind
 * (SAA-4361 / SAA-4385): the kind literal, the role vocabulary, the non-base
 * kind definition at the current plugin API version, the reversible registry
 * registration, and the open contribution envelope shape a contributor
 * publishes.
 */

import { it } from "@decaf-ts/for-testing";
import {
  createContributionKindRegistry,
  PLUGIN_API_VERSION,
  MESSAGE_ACTION_KIND,
  MESSAGE_ACTION_ROLES,
  messageActionKindDefinition,
} from "../../../src/plugin";
import type { MessageActionContribution } from "../../../src/plugin";

const sampleContribution: MessageActionContribution = {
  kind: MESSAGE_ACTION_KIND,
  id: "rewind",
  pluginId: "acme.rewind",
  title: "rewind.action",
  label: "Retract this message",
  order: 900,
  data: {
    action: "retract",
    roles: ["user"],
    icon: "refresh",
    destructive: true,
    confirm: {
      title: "rewind.confirm.title",
      body: "rewind.confirm.body",
    },
  },
};

describe("message-action kind", () => {
  it("uses the stable `message-action` discriminator", () => {
    expect(MESSAGE_ACTION_KIND).toBe("message-action");
  });

  it("declares the mirrored chat role vocabulary", () => {
    expect([...MESSAGE_ACTION_ROLES]).toEqual([
      "user",
      "assistant",
      "system",
      "error",
    ]);
    expect(new Set(MESSAGE_ACTION_ROLES).size).toBe(MESSAGE_ACTION_ROLES.length);
    expect(MESSAGE_ACTION_ROLES).toContain("user");
    expect(MESSAGE_ACTION_ROLES).toContain("assistant");
  });

  it("is not a base UI contribution kind", async () => {
    const { PLUGIN_CONTRIBUTION_KINDS } = await import(
      "../../../src/plugin/constants"
    );
    expect(PLUGIN_CONTRIBUTION_KINDS).not.toContain(MESSAGE_ACTION_KIND);
  });
});

describe("messageActionKindDefinition", () => {
  it("is a non-base kind at the current plugin API version", () => {
    const definition = messageActionKindDefinition();

    expect(definition.kind).toBe(MESSAGE_ACTION_KIND);
    expect(definition.base).toBe(false);
    expect(definition.version).toBe(PLUGIN_API_VERSION);
    expect(PLUGIN_API_VERSION).toBe(2);
    expect(typeof definition.description).toBe("string");
    expect(definition.description?.length).toBeGreaterThan(0);
  });

  it("registers into an open kind registry without adding a base kind", () => {
    const registry = createContributionKindRegistry();
    expect(registry.has(MESSAGE_ACTION_KIND)).toBe(false);
    expect(registry.isInert(MESSAGE_ACTION_KIND)).toBe(true);

    const dispose = registry.register(messageActionKindDefinition());

    expect(registry.has(MESSAGE_ACTION_KIND)).toBe(true);
    expect(registry.isInert(MESSAGE_ACTION_KIND)).toBe(false);
    expect(registry.resolve(MESSAGE_ACTION_KIND)).toMatchObject({
      kind: MESSAGE_ACTION_KIND,
      base: false,
    });

    dispose();
    expect(registry.has(MESSAGE_ACTION_KIND)).toBe(false);
    expect(registry.isInert(MESSAGE_ACTION_KIND)).toBe(true);
  });

  it("unwinds back to inert when the disposer runs twice", () => {
    const registry = createContributionKindRegistry();
    const dispose = registry.register(messageActionKindDefinition());

    dispose();
    dispose();

    expect(registry.has(MESSAGE_ACTION_KIND)).toBe(false);
    expect(registry.isInert(MESSAGE_ACTION_KIND)).toBe(true);
  });

  it("keeps every base kind registered while the additive kind is active", () => {
    const registry = createContributionKindRegistry();
    const before = registry.kinds();
    const dispose = registry.register(messageActionKindDefinition());

    expect(registry.kinds()).toEqual(
      [...before, MESSAGE_ACTION_KIND].sort()
    );
    expect(before.every((kind) => registry.has(kind))).toBe(true);

    dispose();
    expect(registry.kinds()).toEqual(before);
  });
});

describe("message-action contribution envelope", () => {
  it("carries the open Contribution envelope fields and typed payload", () => {
    expect(sampleContribution).toMatchObject({
      kind: "message-action",
      id: "rewind",
      pluginId: "acme.rewind",
      title: "rewind.action",
      label: "Retract this message",
      order: 900,
    });
    expect(sampleContribution.data.action).toBe("retract");
    expect(sampleContribution.data.roles).toEqual(["user"]);
    expect(sampleContribution.data.destructive).toBe(true);
    expect(sampleContribution.data.confirm?.title).toBe("rewind.confirm.title");
  });

  it("partitions as a known contribution only once the kind is registered", () => {
    const registry = createContributionKindRegistry();

    expect(registry.partition([sampleContribution])).toEqual({
      known: [],
      inert: [sampleContribution],
    });

    const dispose = registry.register(messageActionKindDefinition());
    const partition = registry.partition([sampleContribution]);
    expect(partition.known).toEqual([sampleContribution]);
    expect(partition.inert).toEqual([]);
    dispose();
  });
});
