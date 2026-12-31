/**
 * @module tests/unit/ui-contracts.test
 * @description Runtime and compile-time specs for the overlay contracts, `ActionRole`,
 * `DecafToastRole` and the widened `uion` single-key overload.
 * @summary The type assertions in this file are enforced by a real `tsc --noEmit` run driven
 * from `ui-visibility-typecheck.test.ts` (the jest transform is `isolatedModules`).
 */
import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import { Model } from "@decaf-ts/decorator-validation";
import {
  ActionRoles,
  ComponentEventNames,
  DecafComponent,
  getUIAttributeKey,
  UIKeys,
  uion,
  type ActionRole,
  type DecafModalEventDetail,
  type DecafModalOptions,
  type DecafModalPresentationOptions,
  type DecafSpinnerEventDetail,
  type DecafSpinnerOptions,
  type DecafToastButton,
  type DecafToastEventDetail,
  type DecafToastLayout,
  type DecafToastOptions,
  type DecafToastPosition,
  type DecafToastRole,
} from "../../src";

const handler = (): void => undefined;

class ModalProbeComponent extends DecafComponent<Model> {
  title?: string;

  constructor() {
    super();
  }
}

class UionProbeModel extends Model {
  value!: string;

  constructor() {
    super();
  }
}

describe("overlay contracts", () => {
  it("types DecafToastOptions without an open index signature", () => {
    const minimal: DecafToastOptions = { message: "Saved" };
    const complete: DecafToastOptions = {
      message: "Saved",
      header: "Header",
      color: "success",
      duration: 1500,
      position: "bottom",
      animated: true,
      className: "toast",
      icon: "check",
      layout: "stacked",
      translucent: false,
    };
    const defaultDuration: DecafToastOptions = { message: "x", duration: 3000 };
    const position: DecafToastPosition = "top";
    const layout: DecafToastLayout = "baseline";
    const button: DecafToastButton = {
      text: "Undo",
      icon: "undo",
      handler: () => false,
      side: "end",
      role: "cancel",
      htmlAttributes: { "aria-label": "Undo" },
      color: "primary",
      fill: "solid",
      className: ["btn"],
    };
    // @ts-expect-error - unknown toast option key is rejected
    const unknown: DecafToastOptions = { message: "x", nope: true };
    expect([minimal, complete, defaultDuration, position, layout, button]).toHaveLength(6);
    expect(unknown.message).toBe("x");
  });

  it("types DecafToastRole and event details", () => {
    const known: DecafToastRole = "confirm";
    const close: DecafToastRole = ActionRoles.close;
    const custom: DecafToastRole = "custom-role";
    const toastDetail: DecafToastEventDetail<{ id: number }> = { data: { id: 1 }, role: "cancel" };
    const spinnerDetail: DecafSpinnerEventDetail<string> = { data: "x", role: "backdrop" };
    const modalDetail: DecafModalEventDetail<{ ok: boolean }> = { data: { ok: true }, role: "close" };
    const role: ActionRole = "close";
    expect([known, close, custom, role]).toEqual(["confirm", "close", "custom-role", "close"]);
    expect(toastDetail.role).toBe("cancel");
    expect(spinnerDetail.role).toBe("backdrop");
    expect(modalDetail.role).toBe("close");
  });

  it("types DecafSpinnerOptions without an open index signature", () => {
    const empty: DecafSpinnerOptions = {};
    const loading: DecafSpinnerOptions = {
      message: "Loading",
      duration: 0,
      showBackdrop: true,
      backdropDismiss: false,
      translucent: true,
      animated: true,
      keyboardClose: true,
      spinner: null,
      spinnerColor: "primary",
      className: "overlay",
      cssClass: "overlay-legacy",
      id: "loading-1",
      htmlAttributes: { role: "status" },
      overlayIndex: 1,
    };
    // @ts-expect-error - unknown spinner option key is rejected
    const unknown: DecafSpinnerOptions = { nope: true };
    expect(empty).toEqual({});
    expect(loading.spinner).toBeNull();
    expect(unknown).toBeDefined();
  });

  it("types DecafModalOptions from tag, class or instance without an open index signature", () => {
    const presentation: DecafModalPresentationOptions = {
      showBackdrop: true,
      backdropDismiss: false,
      animated: true,
      canDismiss: true,
      focusTrap: true,
      keyboardClose: true,
      className: "modal",
    };
    const fromTag: DecafModalOptions = {
      tag: "my-modal",
      componentProps: {},
      presentation: { backdropDismiss: false },
    };
    const fromClass: DecafModalOptions<ModalProbeComponent> = {
      component: ModalProbeComponent,
      componentProps: { title: "x" },
    };
    const fromInstance: DecafModalOptions<ModalProbeComponent> = {
      component: new ModalProbeComponent(),
    };
    // @ts-expect-error - unknown modal option key is rejected
    const unknown: DecafModalOptions = { nope: true };
    expect(presentation.keyboardClose).toBe(true);
    expect(fromTag.tag).toBe("my-modal");
    expect(fromClass.component).toBe(ModalProbeComponent);
    expect(fromInstance.component).toBeInstanceOf(ModalProbeComponent);
    expect(unknown).toBeDefined();
  });

  it("accepts output event names in the uion single-key overload", () => {
    const changeFactory = uion(ComponentEventNames.Change, handler);
    const literalFactory = uion("ChangeEvent", handler);
    const objectFactory = uion({ [ComponentEventNames.Change]: handler });
    expect(typeof changeFactory).toBe("function");
    expect(typeof literalFactory).toBe("function");
    expect(typeof objectFactory).toBe("function");

    const decorator = uion(ComponentEventNames.Change, handler);
    decorator(UionProbeModel.prototype, "value");
    expect(
      Metadata.get(
        UionProbeModel,
        getUIAttributeKey("value", UIKeys.EVENTS)
      )
    ).toEqual({ [ComponentEventNames.Change]: handler });
  });
});
