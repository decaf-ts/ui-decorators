import { PLUGIN_API_VERSION } from "./constants";
import type { Contribution, ContributionKindDefinition } from "./types";

/**
 * @description Contribution kind discriminator for Session panel activities.
 * @summary Additive client kind (D6/P3-3) contributed by plugins to describe one
 * live activity section in the Session panel. It is *not* a base UI kind: it
 * travels through the open {@link Contribution} envelope, so `apiVersion` stays
 * at 2 and no root slot is added. A host that does not know the kind keeps the
 * envelope inert instead of failing.
 *
 * @constant
 * @type {string}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const SESSION_ACTIVITY_KIND = "session-activity" as const;

/**
 * @description Discriminator type of a {@link SessionActivityContribution}.
 * @summary Union of the single literal value in {@link SESSION_ACTIVITY_KIND}.
 *
 * @typedef {("session-activity")} SessionActivityKind
 * @memberOf module:ui-decorators.plugin
 */
export type SessionActivityKind = typeof SESSION_ACTIVITY_KIND;

/**
 * @description Status vocabulary for Session activity items.
 * @summary The accepted values of {@link SessionActivityItemStatus}, mirroring
 * the upstream Session-panel vocabulary. Active statuses (`attention`,
 * `running`, `waiting`) sort ahead of settled ones so the panel can surface
 * ongoing work first.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const SESSION_ACTIVITY_ITEM_STATUSES = [
  "attention",
  "running",
  "waiting",
  "done",
  "failed",
  "canceled",
  "inactive",
] as const;

/**
 * @description Lifecycle status of one Session activity item.
 * @summary Union of the literal values in {@link SESSION_ACTIVITY_ITEM_STATUSES}.
 *
 * @typedef {("attention"|"running"|"waiting"|"done"|"failed"|"canceled"|"inactive")} SessionActivityItemStatus
 * @memberOf module:ui-decorators.plugin
 */
export type SessionActivityItemStatus =
  (typeof SESSION_ACTIVITY_ITEM_STATUSES)[number];

/**
 * @description One item listed under a Session activity section.
 * @summary A contributor reports one item per unit of work it owns, such as a
 * background job, a subagent, or a side conversation. `text` is the primary
 * one-line label; `detail` is optional secondary text. `time` may carry an
 * epoch timestamp, a literal trailing label, or `null` to suppress the time
 * slot. `weight` is an optional priority used when a host budgets visible
 * items.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface SessionActivityItem {
  /** Stable identity within the contributing activity. */
  id: string;
  /** Where the item is in its life. */
  status: SessionActivityItemStatus;
  /** Primary one-line text shown to the reader. */
  text: string;
  /** Optional secondary line shown under the primary text. */
  detail?: string;
  /**
   * Optional trailing time or status-change timestamp. A number is epoch
   * milliseconds, a string is a literal trailing label, and `null` suppresses
   * the time slot.
   */
  time?: number | string | null;
  /** Optional priority weight used when visible items are budgeted. */
  weight?: number;
}

/**
 * @description Payload of a `session-activity` contribution.
 * @summary One contributor's activity section: a stable `sessionId` scope (when
 * omitted the section applies to every session), whether its count is hidden,
 * and the current item list. Contributors re-register the envelope with a new
 * `items` array to publish live updates; hosts replace the section by
 * `kind` + `id`.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface SessionActivityData {
  /** Session this section belongs to; omitted means every session. */
  sessionId?: string;
  /** When `true` the section reports work without a visible count. */
  uncounted?: boolean;
  /** Current activity items for the section. */
  items: SessionActivityItem[];
}

/**
 * @description Additive client contribution envelope for Session panel activities.
 * @summary `kind` is fixed to {@link SESSION_ACTIVITY_KIND}; `id` is the
 * contributor-defined section identity; `title`/`label` supply the section
 * heading; `order` sorts sections (lower first); `data` carries the Session
 * scope and item list.
 *
 * @typedef {Contribution<SessionActivityKind, SessionActivityData>} SessionActivityContribution
 * @memberOf module:ui-decorators.plugin
 */
export type SessionActivityContribution = Contribution<
  SessionActivityKind,
  SessionActivityData
>;

/**
 * @description Kind descriptor for host registration.
 * @summary Returns a non-base {@link ContributionKindDefinition} at the current
 * {@link PLUGIN_API_VERSION}. A host registers it (or the whole list it builds)
 * through {@link ContributionKindRegistry.register} so the additive kind is
 * known to the open registry without a version bump.
 *
 * @returns {ContributionKindDefinition} The `session-activity` kind descriptor.
 * @function sessionActivityKindDefinition
 * @memberOf module:ui-decorators.plugin
 */
export function sessionActivityKindDefinition(): ContributionKindDefinition {
  return {
    kind: SESSION_ACTIVITY_KIND,
    base: false,
    version: PLUGIN_API_VERSION,
    description:
      "A live Session panel activity section contributed by a plugin",
  };
}
