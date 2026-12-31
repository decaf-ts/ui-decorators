/**
 * @description Runtime override that localizes validator error messages.
 * @summary Patches `BaseValidator.prototype.getMessage` so validators with an
 * instance or static `translateService` delegate message formatting to that
 * service, while validators without one fall back to the original
 * implementation. Importing this module applies the patch once.
 * @module ui/overrides
 * @memberOf module:ui-decorators/ui
 */
import { BaseValidator } from "@decaf-ts/decorator-validation";
import "./validator";

/**
 * @description Original `BaseValidator.getMessage` implementation captured before patching.
 * @summary Kept as the fallback formatter for validators that do not configure a
 * translation service on the instance or its constructor.
 * @constant originalGetMessage
 * @memberOf module:ui-decorators/ui
 */
const originalGetMessage = (
  BaseValidator.prototype as unknown as {
    getMessage(message: string, ...args: any[]): string;
  }
).getMessage;

/**
 * @description Patched `BaseValidator.prototype.getMessage` implementation with translation lookup.
 * @summary Resolves a translate service from the validator instance first and
 * then from its constructor. When a service is found, the message key is
 * translated with the supplied arguments; otherwise the captured original
 * formatter is invoked so existing validator behavior is preserved.
 * @param {string} message - Message template or translation key to format.
 * @param {...any} args - Values interpolated into the message.
 * @returns {string} The translated message when a translate service is available, or the originally formatted message.
 * @function getMessage
 * @memberOf module:ui-decorators/ui
 */
(BaseValidator.prototype as any).getMessage = function (
  this: any,
  message: string,
  ...args: any[]
) {
  const translateService =
    this.translateService ?? (this.constructor as any)?.translateService;
  if (translateService)
    return translateService.translate(message, ...args);
  return originalGetMessage.call(this, message, ...args);
};
