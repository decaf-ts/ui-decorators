/**
 * @description Type definitions for UI components and rendering
 * @summary Defines types and interfaces used throughout the UI decorators library
 * This module contains type definitions for field properties, UI metadata,
 * and other structures used in rendering UI components.
 * @module ui/types
 * @memberOf module:ui-decorators
 */

import { OperationKeys } from "@decaf-ts/db-decorators";
import { ActionRoles, ElementSizes, UIKeys, UIMediaBreakPoints } from "./constants";
import { DecafEventHandler } from "./DecafEventHandler";
import { DecafComponent } from "./DecafComponent";
import { Model } from "@decaf-ts/decorator-validation";
import { RenderingEngine } from "./Rendering";
import { CrudOperations } from "@decaf-ts/db-decorators";

/**
 * @description Interface for defining a UI field or component
 * @summary Represents a renderable UI element with properties and children
 * This interface defines the structure of a UI field or component, including
 * its tag name, properties, and optional children elements.
 *
 * @interface FieldDefinition
 * @template T Additional properties type (defaults to void)
 * @memberOf module:ui-decorators
 *
 * @property {string} tag - The HTML element or component tag name
 * @property {string} [rendererId] - Optional ID of the renderer to use
 * @property props - Combined properties for the field
 * @property {FieldDefinition[]} [children] - Optional child elements
 * @property {UIListItemElementMetadata} [item] - Optional list item metadata
 */
export interface FieldDefinition<T = void> {
  tag: string;
  rendererId?: string;
  props: T & FieldProperties;
  children?: FieldDefinition<T>[];
  item?: UIListItemElementMetadata;
  col?: number | string[];
  row?: number | string[];
  renderSatisfied?: boolean;
}

/**
 * @description A field definition returned by the visibility engine.
 * @summary The engine guarantees that every definition the engine returns
 * carries a fully resolved, boolean `props.visibility.hidden`; authored
 * `props.hidden` is consumed by the engine and never emitted. Consumers must
 * read `props.visibility.hidden` and nothing else.
 *
 * @interface ResolvedFieldDefinition
 * @extends FieldDefinition
 * @template T Additional properties type (defaults to void)
 * @memberOf module:ui-decorators
 *
 * @property {T} props - The field properties, always carrying a resolved
 * {@link UIVisibilityProps} at `props.visibility`.
 * @property {ResolvedFieldDefinition[]} [children] - Child definitions; the
 * contract is recursive, so every child carries the same resolved
 * `props.visibility.hidden` boolean as the root.
 */
export interface ResolvedFieldDefinition<T = void> extends FieldDefinition<T> {
  props: T & FieldProperties & { visibility: UIVisibilityProps };
  children?: ResolvedFieldDefinition<T>[];
}

/**
 * @description Resolved UI visibility for a single render pass.
 * @summary `hidden` is the
 * only visibility decision a UI consumer may read for a rendered definition:
 * the engine computes it once, with the full operation, namespace and
 * feature-flag context, and never emits `props.hidden` or `hideSatisfied`.
 *
 * @interface UIVisibilityProps
 * @memberOf module:ui-decorators
 *
 * @property {boolean} hidden - `true` when the definition must be hidden for
 * this render; always a boolean on engine output.
 */
export interface UIVisibilityCondition<T = unknown> {
  /**
   * @description Controlling property on the same model.
   * @summary When set, `equals`/`notEquals` compare this property's value and a
   * `predicate` receives that property's value.
   */
  field?: string;
  /** @description Value the controlling field must strictly equal. */
  equals?: unknown;
  /** @description Value the controlling field must strictly differ from. */
  notEquals?: unknown;
  /**
   * @description Predicate over the value.
   * @summary Receives the controlling field's value when `field` is set, or the
   * model value when no `field` is declared. The engine does not evaluate it.
   */
  predicate?: (value: T) => boolean;
}

/**
 * @description Dynamic visibility conditions declared by `@showWhen` / `@hiddenWhen`.
 * @summary Exposed on engine output for a rendering engine to re-evaluate on value
 * changes. `ui-decorators` declares and exposes the condition; it never evaluates it.
 * @interface UIVisibilityWhen
 * @memberOf module:ui-decorators
 */
export interface UIVisibilityWhen<T = unknown> {
  /** @description Condition under which the field is shown (`@showWhen`). */
  show?: UIVisibilityCondition<T>;
  /** @description Condition under which the field is hidden (`@hiddenWhen`). */
  hidden?: UIVisibilityCondition<T>;
}

export interface UIVisibilityProps {
  /**
   * @description The resolved visibility decision for this render pass.
   * @summary `true` when the definition must be hidden for the active
   * operation / namespace / feature-flag context. Always a boolean on engine
   * output; UI consumers must read this key and never branch on `props.hidden`.
   * @type {boolean}
   */
  hidden: boolean;
  /**
   * @description Dynamic value-driven conditions declared for the field.
   * @summary Present when `@showWhen` or `@hiddenWhen` decorated the property.
   * Not evaluated by the engine: a rendering engine reads it and re-evaluates the
   * condition on value changes. A consumer combines it with `hidden` (static
   * gates win; a dynamic condition can only hide further).
   * @type {UIVisibilityWhen}
   */
  when?: UIVisibilityWhen;
}

/**
 * @description Interface for field properties including validation
 * @summary Defines common properties and validation rules for UI fields
 * This interface defines the standard properties that can be applied to
 * UI fields, including basic attributes and validation rules.
 *
 * @interface FieldProperties
 * @memberOf module:ui-decorators
 *
 * @property {string} name - The name of the field
 * @property {string} path - The full hierarchical path of the field
 * @property {string} childOf - The parent path of the immediate parent field, if nested
 * @property {string} type - The type of the field (e.g., 'text', 'number')
 * @property {string|number|boolean|Date|Array} value - The current value of the field
 * @property {boolean|Array|string|function} [hidden] - **Authored input only.** Authored visibility metadata (`true`/`false`, a `CrudOperationKeys[]`, a string, or a mapper function). The engine resolves it exactly once into {@link FieldProperties.visibility} and strips it from engine output; a consumer never reads `props.hidden`.
 * @property {boolean} [disabled] - Whether the field is disabled
 * @property {boolean} [required] - Whether the field is required
 * @property {boolean} [readonly] - Whether the field is read-only
 * @property {number} [maxLength] - Maximum length for text fields
 * @property {number} [minLength] - Minimum length for text fields
 * @property {number|Date} [max] - Maximum value for numeric or date fields
 * @property {number|Date} [min] - Minimum value for numeric or date fields
 * @property {string} [pattern] - Regex pattern for validation
 * @property {number} [step] - Step value for numeric fields
 * @property {string} [format] - Format string for date fields
 * @property {string} [equals] - Field must equal the value of this field
 * @property {string} [diff] - Field must differ from the value of this field
 * @property {string} [lessThan] - Field must be less than this field
 * @property {string} [lessThanOrEqual] - Field must be less than or equal to this field
 * @property {string} [greaterThan] - Field must be greater than this field
 * @property {string} [greaterThanOrEqual] - Field must be greater than or equal to this field
 */
export type FieldValue =
  | string
  | number
  | boolean
  | Date
  | string[]
  | number[]
  | boolean[]
  | Date[];

export interface FieldProperties {
  name: string;
  path: string;
  childOf?: string;
  type: string;
  value: FieldValue;
  hidden?: boolean | CrudOperationKeys[] | string | ((ctx: unknown) => boolean);
  /**
   * @description The single resolved visibility decision for this render pass.
   * @summary The visibility engine computes `visibility.hidden`
   * once, with the full operation / namespace / feature-flag context, before a
   * definition is handed to a consumer. It is required on engine output and
   * optional on hand-authored definitions. This is the only visibility key a
   * UI consumer may read.
   * @type {UIVisibilityProps}
   */
  visibility?: UIVisibilityProps;
  /**
   * @description Opts a hidden field back into form participation.
   * @summary When `false` (the default), a field kept in the render tree with
   * `props.visibility.hidden === true` is still rendered hidden but its
   * renderer must not register a form control, validate it, or include it in
   * submitted data. Setting `includeHidden` (usually through the parent/global
   * props, from which it is inherited) includes the hidden subtree in the form.
   * @type {boolean}
   */
  includeHidden?: boolean;
  disabled?: boolean;
  // Validation
  required?: boolean;
  readonly?: boolean;
  maxLength?: number;
  minLength?: number;
  max?: number | Date;
  min?: number | Date;
  pattern?: string;
  step?: number;
  format?: string;
  pk?: string;
  subType?: string;
  multiple?: boolean;
  customTypes?: string | string[];
  validationMessage?: string | string[];
  options?: Record<string, unknown>[];
  row?: number;
  col?: number;
  page?: number;
  // pages?: number | IPagedComponentProperties[];
  [UIKeys.EQUALS]?: string;
  [UIKeys.DIFF]?: string;
  [UIKeys.LESS_THAN]?: string;
  [UIKeys.LESS_THAN_OR_EQUAL]?: string;
  [UIKeys.GREATER_THAN]?: string;
  [UIKeys.GREATER_THAN_OR_EQUAL]?: string;
}

/**
 * @typedef UIElementMetadata
 * @memberOf module:ui-decorators
 */
export type UIElementMetadata = {
  tag: string;
  props?: Record<string, any>;
  serialize?: boolean;
};

/**
 * @typedef UIElementMetadata
 * @memberOf module:ui-decorators
 */
export type UIModelMetadata = Omit<UIElementMetadata, "serialize">;

/**
 * @typedef UIPropMetadata
 * @memberOf module:ui-decorators
 */
export type UIPropMetadata = {
  name: string;
  stringify: boolean;
};

/**
 * @typedef CrudOperationKeys
 * @memberOf module:ui-decorators
 */
export type CrudOperationKeys =
  | OperationKeys.CREATE
  | OperationKeys.READ
  | OperationKeys.UPDATE
  | OperationKeys.DELETE;

export interface UIVisibilityContext {
  target: object;
  property?: string;
  operation?: CrudOperationKeys;
  namespace?: string;
  namespaces: ReadonlySet<string>;
  globalProps?: Record<string, unknown>;
  evaluateFlag?: (key: string, defaultValue?: boolean) => boolean;
}

export type UIVisibilityPredicate = (context: UIVisibilityContext) => boolean;

export type UIVisibilityGateKind = "show" | "hide";

export interface UIVisibilityResolution {
  renderSatisfied: boolean;
  hideSatisfied: boolean;
  visible: boolean;
}

export interface UIVisibilityGate {
  id: string;
  kind: UIVisibilityGateKind;
  predicate: UIVisibilityPredicate;
}

/**
 * @typedef UIListPropMetadata
 * @memberOf module:ui-decorators
 */
export type UIListPropMetadata = {
  name: string;
  props: Record<string, any>;
};

/**
 * @typedef UIListModelMetadata
 * @memberOf module:ui-decorators
 */
export type UIListModelMetadata = {
  item: UIListItemElementMetadata;
};

/**
 * @typedef UIListItemElementMetadata
 * @memberOf module:ui-decorators
 */
export type UIListItemElementMetadata = {
  tag: string;
  props?: Record<string, any>;
  mapper?: Record<string, string>;
};

/**
 * @typedef UILayoutMetadata
 * @memberOf module:ui-decorators
 */
export type UILayoutMetadata = {
  cols?: number;
  rows?: number | string[];
  props?: Record<string, any>;
};

/**
 * @typedef UIClassMetadata
 * @memberOf module:ui-decorators
 */
export type UIClassMetadata =
  | UILayoutMetadata
  | UIModelMetadata
  | UIHandlerMetadata
  | UIListModelMetadata;

export type UILayoutCol =
  | number
  | typeof ElementSizes.half
  | typeof ElementSizes.full
  | typeof ElementSizes.auto
  | typeof ElementSizes.expand;

export type UIListItemPosition = "title" | "description" | "info" | "subinfo";

export type UIFunctionLike = (...args: any[]) => any | Promise<any>;

export type UIEventHandler = (
  instance: DecafComponent<Model>,
  renderEngine: RenderingEngine,
  ...args: any[]
) => any | Promise<any>;

export type UIEventName = keyof Pick<
  DecafEventHandler,
  "render" | "initialize" | "handleClick" | "refresh"
>;

export type UIEventProperty = Record<string, UIFunctionLike>;
export type UIHandlerMetadata = {
  handlers?: UIEventProperty;
};

/**
 * @typedef UILayoutPropMetadata
 * @memberOf module:ui-decorators
 */
export type UILayoutPropMetadata = {
  name: string;
  props: Record<string, any> & {
    col: UILayoutCol;
    row: number | string[];
  };
};

/**
 * @description Semantic action role derived from {@link ActionRoles}.
 * @summary Keeps editor autocomplete for the known roles while allowing custom
 * role strings where a consumer accepts them.
 * @typeDef ActionRole
 * @memberOf module:ui-decorators
 */
export type ActionRole = (typeof ActionRoles)[keyof typeof ActionRoles];

/**
 * @description Dismissal role returned by toast actions.
 * @summary Represents the role reported when a toast is closed, including the
 * known {@link ActionRole} values, custom roles, or an undefined result when no
 * role is set.
 *
 * @typedef {ActionRole | string | undefined} DecafToastRole
 * @memberOf module:ui-decorators
 */
export type DecafToastRole = ActionRole | string & {} | undefined;

export type UIMediaBreakPointsType =
  | UIMediaBreakPoints.SMALL
  | UIMediaBreakPoints.MEDIUM
  | UIMediaBreakPoints.LARGE
  | UIMediaBreakPoints.XLARGE;

/**
 * @description Screen anchor from which a toast enters.
 * @typeDef DecafToastPosition
 * @memberOf module:ui-decorators
 */
export type DecafToastPosition = "top" | "bottom" | "middle";

/**
 * @description Content arrangement supported by toast layouts.
 * @typeDef DecafToastLayout
 * @memberOf module:ui-decorators
 */
export type DecafToastLayout = "baseline" | "stacked";

/**
 * @description Action button rendered inside a toast.
 * @summary Framework-neutral button contract: label, icon, handler, side, role,
 * extra HTML attributes, color, fill and custom classes.
 * @interface DecafToastButton
 * @memberOf module:ui-decorators
 */
export interface DecafToastButton {
  /** @description Visible button label. */
  text?: string;
  /** @description Optional icon name rendered before the label. */
  icon?: string;
  /** @description Click handler; returning `false` keeps the toast open. */
  handler?: () => boolean | void | Promise<boolean | void>;
  /** @description Side of the toast where the button is rendered. */
  side?: "start" | "end";
  /** @description Semantic role; `cancel` renders with neutral styling. */
  role?: string;
  /** @description Extra HTML attributes applied to the button element. */
  htmlAttributes?: Record<string, unknown>;
  /** @description Semantic color override for the action button. */
  color?: string;
  /** @description Visual fill treatment for the action button. */
  fill?: string;
  /** @description Custom classes applied to the action button. */
  className?: string | string[];
}

/**
 * @description Payload emitted by toast lifecycle events.
 * @summary Carries optional event data and the role that caused the event.
 * @template T - Type of the optional event data.
 * @interface DecafToastEventDetail
 * @memberOf module:ui-decorators
 */
export interface DecafToastEventDetail<T = unknown> {
  /** @description Optional data associated with the event. */
  data?: T;
  /** @description Role that caused the event (for example `cancel`, `timeout`). */
  role?: string;
}

/**
 * @description Toast presentation options.
 * @summary Framework-neutral toast contract. `duration` is in milliseconds and
 * defaults to 3000 when omitted (`0` keeps the toast open); every field except
 * `message` is optional. Dynamic `buttons` are not declared yet to keep existing
 * consumers assignable.
 * @interface DecafToastOptions
 * @memberOf module:ui-decorators
 */
export type DecafToastOptions = {
  /** @description Visible toast message. */
  message: string;
  /** @description Optional toast header. */
  header?: string;
  /** @description Semantic color driving the palette and default status icon. */
  color?: string;
  /** @description Auto-dismiss duration in milliseconds (default 3000; `0` keeps it open). */
  duration?: number;
  /** @description Screen anchor from which the toast enters. */
  position?: DecafToastPosition;
  /** @description Whether the enter/exit transitions run. */
  animated?: boolean;
  /** @description Custom classes applied to the toast surface. */
  className?: string;
  /** @description Icon overriding the color-derived one. */
  icon?: string;
  /** @description Content arrangement of the toast. */
  layout?: DecafToastLayout;
  /** @description Whether the toast surface renders translucent. */
  translucent?: boolean;
};

/**
 * @description Loading overlay options.
 * @summary Framework-neutral loading-overlay contract. `duration` is in
 * milliseconds (`0` keeps the overlay open); `spinner` names the spinner design
 * or is `null` to render none; `cssClass` is the legacy alias for `className`.
 * @interface DecafSpinnerOptions
 * @memberOf module:ui-decorators
 */
export type DecafSpinnerOptions = {
  /** @description Message shown in the overlay. */
  message?: string;
  /** @description Auto-dismiss duration in milliseconds (`0` keeps it open). */
  duration?: number;
  /** @description Whether the overlay renders a backdrop. */
  showBackdrop?: boolean;
  /** @description Whether clicking the backdrop dismisses the overlay. */
  backdropDismiss?: boolean;
  /** @description Whether the overlay surface renders translucent. */
  translucent?: boolean;
  /** @description Whether present/dismiss transitions run. */
  animated?: boolean;
  /** @description Whether the Escape key closes the overlay. */
  keyboardClose?: boolean;
  /** @description Spinner design name, or `null` to render no spinner. */
  spinner?: string | null;
  /** @description Color token applied to the spinner. */
  spinnerColor?: string;
  /** @description Custom class applied to the overlay surface. */
  className?: string;
  /** @description Legacy alias for `className`. */
  cssClass?: string;
  /** @description Stable identifier for the overlay. */
  id?: string;
  /** @description Extra HTML attributes applied to the overlay element. */
  htmlAttributes?: Record<string, unknown>;
  /** @description Stacking index used when multiple overlays are presented. */
  overlayIndex?: number;
};

/**
 * @description Payload emitted by loading overlay lifecycle events.
 * @summary Carries optional dismissal data and the role that caused the event.
 * @template T - Type of the optional event data.
 * @interface DecafSpinnerEventDetail
 * @memberOf module:ui-decorators
 */
export interface DecafSpinnerEventDetail<T = unknown> {
  /** @description Optional data associated with the event. */
  data?: T;
  /** @description Role that caused the event (for example `backdrop`, `timeout`). */
  role?: string;
}

/**
 * @description Framework-neutral presentation options for a modal.
 * @summary Subset of host modal presentation flags that both Angular and React
 * integrations can map onto their own modal options.
 * @interface DecafModalPresentationOptions
 * @memberOf module:ui-decorators
 */
export interface DecafModalPresentationOptions {
  /** @description Whether the modal renders a backdrop. */
  showBackdrop?: boolean;
  /** @description Whether clicking the backdrop dismisses the modal. */
  backdropDismiss?: boolean;
  /** @description Whether present/dismiss transitions run. */
  animated?: boolean;
  /** @description Whether the user can dismiss the modal. */
  canDismiss?: boolean;
  /** @description Whether focus is trapped inside the modal. */
  focusTrap?: boolean;
  /** @description Whether the Escape key closes the modal. */
  keyboardClose?: boolean;
  /** @description Custom class applied to the modal surface. */
  className?: string;
}

/**
 * @description Options for creating a modal from a component class/instance or tag.
 * @summary Accepts a component instance, a component class or a registered `tag`,
 * with per-component props and a neutral presentation subset. No open index
 * signature: unknown top-level keys are rejected.
 * @template T - Component type created by the modal.
 * @interface DecafModalOptions
 * @memberOf module:ui-decorators
 */
type DecafModalComponentType<T> = new (...args: any[]) => T;
type DecafModalComponentProps<T> = Partial<Record<keyof T, unknown>>;

export interface DecafModalOptions<T extends DecafComponent<Model> = DecafComponent<Model>> {
  /** @description Component instance or component class rendered by the modal. */
  component?: T | DecafModalComponentType<T>;
  /** @description Registered component tag rendered by the modal. */
  tag?: string;
  /** @description Per-component props keyed by the component's own fields. */
  componentProps?: DecafModalComponentProps<T>;
  /** @description Global values available to the modal content and handlers. */
  globals?: Record<string, unknown>;
  /** @description Framework-neutral presentation options. */
  presentation?: DecafModalPresentationOptions;
}

/**
 * @description Payload emitted by modal lifecycle events.
 * @summary Carries optional data and the dismissal role (`confirm`, `cancel`, `close`).
 * @template T - Type of the optional event data.
 * @interface DecafModalEventDetail
 * @memberOf module:ui-decorators
 */
export interface DecafModalEventDetail<T = unknown> {
  /** @description Optional data associated with the event. */
  data?: T;
  /** @description Action role that dismissed the modal. */
  role?: ActionRole;
}

/**
 * @description Interfaces for UI form components
 * @summary Defines interfaces for form fields with CRUD operations
 * This module contains interfaces that extend basic field properties with
 * CRUD operation information for form generation.
 * @module ui/interfaces
 * @memberOf module:ui-decorators
 */

/**
 * @description Form field interface with CRUD operation information
 * @summary Extends basic field properties with a specific CRUD operation
 * This interface represents a form field that is associated with a specific
 * CRUD operation (Create, Read, Update, Delete). It combines all the standard
 * field properties with an operation property.
 *
 * @interface CrudFormField
 * @extends FieldProperties
 * @memberOf module:ui-decorators
 *
 * @property {CrudOperations} operation - The CRUD operation associated with this field
 */
export interface CrudFormField extends FieldProperties {
  /**
   * @description The CRUD operation associated with this field
   * @summary Specifies which operation (Create, Read, Update, Delete) this field is for
   */
  operation: CrudOperations;
}

/**
 * @description Interface for defining a page/step in a multi-step form or wizard
 * @summary Provides metadata for individual pages in stepped model forms
 * This interface represents a single page or step in a multi-step form workflow.
 * It allows defining optional title and description metadata for each page,
 * which can be used to display step indicators, progress bars, or navigation labels.
 * Used in conjunction with the @uisteppedmodel decorator.
 *
 * @interface IPagedComponentProperties
 * @memberOf module:ui-decorators
 *
 * @property {string} [title] - Optional title for the page/step (e.g., "Personal Information")
 * @property {string} [description] - Optional description providing additional context for the page
 *
 * @example
 * // Define pages for a multi-step wizard
 * const wizardPages: IPagedComponentProperties[] = [
 *   { title: 'Personal Info', description: 'Enter your basic details' },
 *   { title: 'Contact', description: 'Provide your contact information' },
 *   { title: 'Review', description: 'Review and confirm your information' }
 * ];
 *
 * @uisteppedmodel('div', wizardPages, true)
 * class RegistrationWizard extends Model {
 *   // Properties with @uipageprop decorators
 * }
 */
export interface IPagedComponentProperties {
  title?: string;
  description?: string;
  pages?: number | IPagedComponentProperties[];
  rows?: number | string[];
  cols?: number | string[];
}
