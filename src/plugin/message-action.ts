import { PLUGIN_API_VERSION } from "./constants";
import type { Contribution, ContributionKindDefinition } from "./types";

/**
 * @description Contribution kind discriminator for chat message actions.
 * @summary Additive client kind (D2/P1-2) contributed by plugins that place an
 * action on an existing chat message row. It is *not* a base UI kind: it
 * travels through the open {@link Contribution} envelope, so `apiVersion` stays
 * at 2 and no root slot is added. A host that does not know the kind keeps the
 * envelope inert instead of failing.
 *
 * @constant
 * @type {string}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const MESSAGE_ACTION_KIND = "message-action" as const;

/**
 * @description Discriminator type of a {@link MessageActionContribution}.
 * @summary Union of the single literal value in {@link MESSAGE_ACTION_KIND}.
 *
 * @typedef {("message-action")} MessageActionKind
 * @memberOf module:ui-decorators.plugin
 */
export type MessageActionKind = typeof MESSAGE_ACTION_KIND;

/**
 * @description Chat message roles a message action may target.
 * @summary Mirrors the chat read-model vocabulary. A contribution that omits
 * `roles` applies to every role; an explicit list restricts the action to the
 * matching rows.
 *
 * @constant
 * @type {string[]}
 * @readonly
 * @memberOf module:ui-decorators.plugin
 */
export const MESSAGE_ACTION_ROLES = [
  "user",
  "assistant",
  "system",
  "error",
] as const;

/**
 * @description Chat message role a message action may target.
 * @summary Union of the literal values in {@link MESSAGE_ACTION_ROLES}.
 *
 * @typedef {("user"|"assistant"|"system"|"error")} MessageActionRole
 * @memberOf module:ui-decorators.plugin
 */
export type MessageActionRole = (typeof MESSAGE_ACTION_ROLES)[number];

/**
 * @description Optional confirmation a host shows before running a message action.
 * @summary Destructive or irreversible actions (such as retracting a message)
 * declare the copy the host renders in its confirmation surface. Strings are
 * translation keys with a human-readable fallback supplied by `label` fields on
 * the contribution.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface MessageActionConfirmation {
  /** Confirmation heading (translation key or literal). */
  title: string;
  /** Optional explanatory body (translation key or literal). */
  body?: string;
  /** Optional confirm-button label (translation key or literal). */
  confirmLabel?: string;
  /** Optional cancel-button label (translation key or literal). */
  cancelLabel?: string;
}

/**
 * @description Payload of a `message-action` contribution.
 * @summary A host action identifier the chat dispatches when the action is
 * selected, the message roles it applies to, an optional icon, whether it is
 * destructive, and optional confirmation copy. The action id is stable within
 * the contributing plugin, so the host can route it without knowing the
 * contributor.
 *
 * @interface
 * @memberOf module:ui-decorators.plugin
 */
export interface MessageActionData {
  /** Host action identifier raised when the user selects the action. */
  action: string;
  /** Message roles the action applies to; omitted means every role. */
  roles?: MessageActionRole[];
  /** Optional icon identifier resolved by the chat action bar. */
  icon?: string;
  /** Whether the action is destructive and should render with danger styling. */
  destructive?: boolean;
  /** Optional confirmation the host shows before dispatching the action. */
  confirm?: MessageActionConfirmation;
}

/**
 * @description Additive client contribution envelope for chat message actions.
 * @summary `kind` is fixed to {@link MESSAGE_ACTION_KIND}; `id` is the
 * contributor-defined action identity; `title`/`label` supply the visible label
 * and its fallback; `order` sorts actions in the overflow menu (lower first);
 * `data` carries the host action id, role scope, and presentation hints.
 *
 * @typedef {Contribution<MessageActionKind, MessageActionData>} MessageActionContribution
 * @memberOf module:ui-decorators.plugin
 */
export type MessageActionContribution = Contribution<
  MessageActionKind,
  MessageActionData
>;

/**
 * @description Kind descriptor for host registration.
 * @summary Returns a non-base {@link ContributionKindDefinition} at the current
 * {@link PLUGIN_API_VERSION}. A host registers it (or the whole list it builds)
 * through {@link ContributionKindRegistry.register} so the additive kind is
 * known to the open registry without a version bump.
 *
 * @returns {ContributionKindDefinition} The `message-action` kind descriptor.
 * @function messageActionKindDefinition
 * @memberOf module:ui-decorators.plugin
 */
export function messageActionKindDefinition(): ContributionKindDefinition {
  return {
    kind: MESSAGE_ACTION_KIND,
    base: false,
    version: PLUGIN_API_VERSION,
    description: "A per-message chat action contributed by a plugin",
  };
}
