import {
  defineExtension,
  Metadata,
  registerExtensionPack,
} from "@decaf-ts/decoration";
import { PACKAGE_NAME, VERSION } from "./version";
import {
  BaseValidator,
  Model,
  ModelBuilder,
} from "@decaf-ts/decorator-validation";
import {
  renderedByOf,
  uiDecorationOf,
  uiElementOf,
  uiHandlersFor,
  uiHiddenOn,
  uiIsHidden,
  uiIsHiddenOn,
  uiLayoutOf,
  uiListItems,
  uiListModelOf,
  uiModelOf,
  uiPropertiesOf,
  uiTypeOf,
} from "./model/introspection";
import { render } from "./model/render";
import {
  renderedBy as renderedByDecorator,
  uihandlers,
  uilayout,
  uilistmodel,
  uimodel,
  uisteppedmodel,
} from "./model/decorators";

/**
 * @description Extension pack identifier for `@decaf-ts/ui-decorators`
 * @summary Name used when registering the ui-decorators extension pack with the decoration registry
 * @const UI_DECORATORS_EXTENSION
 * @memberOf module:ui-decorators
 */
export const UI_DECORATORS_EXTENSION = "@decaf-ts/ui-decorators";

let modelRegistration: ReturnType<typeof registerExtensionPack> | undefined;
/**
 * @description Installation handle returned by {@link installUiDecorators}
 * @summary Carries the extension name and disposes the installed Model, BaseValidator and ModelBuilder extensions.
 * @interface UiDecoratorsInstallation
 * @memberOf module:ui-decorators
 */
export interface UiDecoratorsInstallation {
  readonly name: string;
  dispose(): void;
}

let installation: UiDecoratorsInstallation | undefined;

let libraryRegistered = false;

/**
 * @description Registers the package version in decoration metadata
 * @summary Temporarily allows metadata re-registration, registers the package name and version, and restores the previous policy in a `finally` block so the global flag cannot leak when registration throws. Runs once per module instance.
 * @function registerLibraryVersion
 * @memberOf module:ui-decorators
 */
function registerLibraryVersion(): void {
  if (libraryRegistered) return;
  Metadata.allowReregistration(true);
  try {
    Metadata.registerLibrary(PACKAGE_NAME, VERSION);
  } finally {
    Metadata.allowReregistration(false);
  }
  libraryRegistered = true;
}
let baseGetMessage:
  | ((this: any, message: string, ...args: any[]) => string)
  | undefined;

function modelRender<M extends Model>(this: M, ...args: any[]) {
  return render(this, ...args);
}

function translatedGetMessage(
  this: any,
  message: string,
  ...args: any[]
): string {
  const translateService =
    this.translateService ?? (this.constructor as any)?.translateService;
  if (translateService)
    return translateService.translate(message, ...args);
  return baseGetMessage!.call(this, message, ...args);
}

function builderUimodel(
  this: ModelBuilder<any>,
  tag?: string,
  props?: Record<string, any>
) {
  return this.decorateClass(uimodel(tag, props));
}

function builderRenderedBy(this: ModelBuilder<any>, engine: string) {
  return this.decorateClass(renderedByDecorator(engine));
}

function builderUilistmodel(
  this: ModelBuilder<any>,
  name?: string,
  props?: Record<string, any>
) {
  return this.decorateClass(uilistmodel(name, props));
}

function builderUihandlers(
  this: ModelBuilder<any>,
  props?: Record<string, any>
) {
  return this.decorateClass(uihandlers(props));
}

function builderUilayout(
  this: ModelBuilder<any>,
  tag: string,
  colsMode?: number | boolean,
  rows?: number | string[],
  props?: any
) {
  return this.decorateClass(uilayout(tag, colsMode, rows, props));
}

function builderUisteppedmodel(
  this: ModelBuilder<any>,
  tag: string,
  pages?: number | any[],
  paginated?: boolean,
  props?: any
) {
  return this.decorateClass(uisteppedmodel(tag, pages, paginated, props));
}

const builderExtensions: Record<string, (...args: any[]) => any> = {
  uimodel: builderUimodel,
  renderedBy: builderRenderedBy,
  uilistmodel: builderUilistmodel,
  uihandlers: builderUihandlers,
  uilayout: builderUilayout,
  uisteppedmodel: builderUisteppedmodel,
};

/**
 * @description Installs the ui-decorators extension pack
 * @summary Registers the package version, exposes the UI introspection statics and `Model.render` prototype, and adds the translation-aware `BaseValidator.getMessage` and ModelBuilder UI extensions. Idempotent: repeated calls return the existing installation.
 * @returns {UiDecoratorsInstallation} The active installation handle.
 * @function installUiDecorators
 * @memberOf module:ui-decorators
 */
export function installUiDecorators(): UiDecoratorsInstallation {
  registerLibraryVersion();
  if (installation) return installation;
  baseGetMessage = (BaseValidator.prototype as any).getMessage;
  modelRegistration = registerExtensionPack({
    name: UI_DECORATORS_EXTENSION,
    statics: {
      Model: {
        renderedBy: renderedByOf,
        uiPropertiesOf,
        uiDecorationOf,
        uiModelOf,
        uiElementOf,
        uiListModelOf,
        uiHandlersFor,
        uiLayoutOf,
        uiIsHidden,
        uiIsHiddenOn,
        uiHiddenOn,
        uiTypeOf,
        uiListItems,
      },
    },
    prototype: {
      Model: {
        render: modelRender,
      },
    },
  });
  modelRegistration.install({ Model });
  const disposers: Array<() => void> = [];
  try {
    disposers.push(
      defineExtension(
        BaseValidator,
        "prototype",
        "getMessage",
        translatedGetMessage,
        {
          owner: UI_DECORATORS_EXTENSION,
          onConflict: "override",
        }
      )
    );
    for (const [key, fn] of Object.entries(builderExtensions)) {
      disposers.push(
        defineExtension(ModelBuilder, "prototype", key, fn, {
          owner: UI_DECORATORS_EXTENSION,
          onConflict: "override",
        })
      );
    }
  } catch (error) {
    for (const dispose of disposers.reverse()) dispose();
    modelRegistration.dispose();
    modelRegistration = undefined;
    baseGetMessage = undefined;
    throw error;
  }
  const handle = {
    name: UI_DECORATORS_EXTENSION,
    dispose() {
      if (installation !== handle) return;
      for (const dispose of [...disposers].reverse()) dispose();
      disposers.length = 0;
      modelRegistration?.dispose();
      modelRegistration = undefined;
      baseGetMessage = undefined;
      installation = undefined;
    },
  };
  installation = handle;
  return handle;
}

/**
 * @description Uninstalls the ui-decorators extension pack
 * @summary Disposes the active installation and clears cached registration so a later install re-registers the extension.
 * @function uninstallUiDecorators
 * @memberOf module:ui-decorators
 */
export function uninstallUiDecorators(): void {
  installation?.dispose();
  installation = undefined;
}
