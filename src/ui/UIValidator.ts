import { Validator } from "@decaf-ts/decorator-validation";
import { DecafTranslateService } from "./DecafTranslateService";

/**
 * @description Abstract base class for UI-aware validators.
 * @summary Extends the core {@link Validator} with translation support for
 * validation messages. When a static {@link UIValidator.translateService} is
 * configured, {@link UIValidator.getMessage} translates message keys through
 * it with the supplied arguments; otherwise it delegates to the base
 * `Validator.getMessage` implementation.
 * @class UIValidator
 * @abstract
 * @extends Validator
 * @example
 * ```typescript
 * import { UIValidator } from "@decaf-ts/ui-decorators";
 *
 * class CustomValidator extends UIValidator {
 *   hasErrors(value: any): string | undefined {
 *     return value ? undefined : this.getMessage("validation.custom");
 *   }
 * }
 * ```
 * @memberOf module:ui-decorators/ui
 */
export abstract class UIValidator extends Validator {
  /**
   * @description Translate service used to localize validation messages.
   * @summary When set, {@link UIValidator.getMessage} delegates message
   * formatting to this service; when unset, the inherited formatter is used.
   * @type {DecafTranslateService}
   * @memberOf module:ui-decorators/ui
   */
  static override translateService: DecafTranslateService;

  /**
   * @description Formats or translates a validation error message.
   * @summary Uses the static {@link UIValidator.translateService} when
   * configured to translate the message key with the supplied arguments;
   * otherwise falls back to `Validator.getMessage`.
   * @param {string} message - Message template or translation key.
   * @param {...any} args - Values interpolated into the message.
   * @returns {string} The translated or formatted validation message.
   * @function getMessage
   * @memberOf module:ui-decorators/ui
   */
  override getMessage(message: string, ...args: any[]): string {
    if (UIValidator.translateService)
      return UIValidator.translateService.translate(message, ...args);
    return super.getMessage(message, ...args);
  }
}
