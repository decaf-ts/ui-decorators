/**
 * @module ui/routes/types
 * @description Type aliases used by route decorator metadata.
 * @summary Defines page input properties, guard inheritance modes, recorded guard metadata,
 * guard slot handlers and the lazy model loader type. Interface declarations live in
 * `interfaces.ts`.
 * @memberOf module:ui-decorators/ui
 */
import type { Constructor } from "@decaf-ts/decoration";
import type { UIFunctionLike } from "../types";

/**
 * @description Input properties accepted by a decorated page route.
 * @summary Allows page-specific keys while retaining the model value used to configure CRUD
 * rendering; property names are derived from `P`, but values remain open for router bindings.
 * @template P - Page component shape whose property names may be configured.
 * @typeDef UiPageProps
 * @memberOf module:ui-decorators/ui
 */
export type UiPageProps<P = Record<string, unknown>> = Partial<
  Record<keyof P, unknown>
> & {
  model?: string | Constructor<unknown> | ModelLoader;
  [key: string]: unknown;
};

/**
 * @description Guard slot handler accepted by the route guard decorators.
 * @summary Wide handler type: a callback function or a guard class constructor. Host frameworks
 * narrow it to their router guard signatures.
 * @typeDef UiGuardHandler
 * @memberOf module:ui-decorators/ui
 */
export type UiGuardHandler = UIFunctionLike | Constructor<unknown>;

/**
 * @description Inheritance mode selected by the second `@uiguard` argument.
 * @summary Omitted means `true`; `true` inherits every eligible parent key. An array adds named keys
 * to the effective list and accumulates down the branch unless an ancestor selected `true`. `false`
 * resets the list before the route receives parent keys and starts an empty list for descendants.
 * @typeDef UiGuardInheritance
 * @memberOf module:ui-decorators/ui
 */
export type UiGuardInheritance = boolean | string[];

/**
 * @description Metadata recorded for a configured route guard.
 * @summary Stores application keys in `props` with the selected inheritance policy. Callback
 * metadata is stored separately under keys from `RouteActivationHandlerKeys`.
 * @typeDef UiGuardMetadata
 * @memberOf module:ui-decorators/ui
 */
export type UiGuardMetadata = Record<"props", Record<string, unknown>> & {
  inheritKeys: UiGuardInheritance;
};

/**
 * @description Lazy model loader type for route model declarations.
 * @summary A function returning the model constructor's promise. The module evaluates
 * on first resolution (registering the class through `@model()`), so the route stays out of the
 * main bundle. Declared in `@uipage({ model })`; the route transformation resolves it before
 * page activation and input binding.
 * @typeDef ModelLoader
 * @memberOf module:ui-decorators/ui
 */
export type ModelLoader = () => Promise<Constructor<unknown>>;
