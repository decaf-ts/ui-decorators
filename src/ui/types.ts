/**
 * @description Type definitions for UI components and rendering
 * @summary Defines types and interfaces used throughout the UI decorators library
 * This module contains type definitions for field properties, UI metadata,
 * and other structures used in rendering UI components.
 * @module ui/types
 * @memberOf module:ui-decorators
 */

import { OperationKeys } from "@decaf-ts/db-decorators";
import { ElementSizes, UIKeys, UIMediaBreakPoints } from "./constants";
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
export interface UIVisibilityProps {
  /**
   * @description The resolved visibility decision for this render pass.
   * @summary `true` when the definition must be hidden for the active
   * operation / namespace / feature-flag context. Always a boolean on engine
   * output; UI consumers must read this key and never branch on `props.hidden`.
   * @type {boolean}
   */
  hidden: boolean;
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
 * @description Dismissal role returned by toast actions.
 * @summary Represents the role reported when a toast is closed, including the
 * default cancel role, custom roles, or an undefined result when no role is set.
 *
 * @typedef {('cancel' | string | undefined)} DecafToastRole
 * @memberOf module:ui-decorators
 */
export type DecafToastRole = "cancel" | string | undefined;

export type UIMediaBreakPointsType =
  | UIMediaBreakPoints.SMALL
  | UIMediaBreakPoints.MEDIUM
  | UIMediaBreakPoints.LARGE
  | UIMediaBreakPoints.XLARGE;

export type DecafSpinnerOptions = {
  cssClass?: string;
  duration?: number;
  message?: string;
  [key: string]: any;
};

export interface DecafModalOptions<T extends DecafComponent<Model>> {
  component: T;
  componentProps?: Partial<keyof DecafComponent<Model>> &
    Record<string, unknown>;
  [key: string]: unknown;
}

export type DecafToastOptions = {
  message: string;
  duration: 3000;
  position: "top" | "bottom" | "middle";
  color?: string;
  [key: string]: any;
};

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
