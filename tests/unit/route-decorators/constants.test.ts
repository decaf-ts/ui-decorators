/**
 * @module tests/unit/route-decorators/constants.test
 * @description Unit specs for the route decorator constants and `ActionRoles`.
 * @summary Proves that `ActionRoles` carries the CRUD, form and `close` roles, and that the route
 * metadata keys keep their stable `uiroutes`/`uipage`/`uiguard` layout.
 */
import { OperationKeys } from "@decaf-ts/db-decorators";
import { ActionRoles } from "../../../src/ui/constants";
import {
  DEFAULT_INHERIT_KEYS,
  RouteActivationHandlerKeys,
  RouteKeys,
} from "../../../src/ui/routes/constants";

describe("ui-decorators route constants", () => {
  it("exposes the CRUD, form and close action roles", () => {
    expect(ActionRoles.cancel).toBe("cancel");
    expect(ActionRoles.confirm).toBe("confirm");
    expect(ActionRoles.submit).toBe("submit");
    expect(ActionRoles.clear).toBe("clear");
    expect(ActionRoles.close).toBe("close");
    expect(ActionRoles.back).toBe("back");
    expect(ActionRoles.create).toBe(OperationKeys.CREATE);
    expect(ActionRoles.read).toBe(OperationKeys.READ);
    expect(ActionRoles.update).toBe(OperationKeys.UPDATE);
    expect(ActionRoles.delete).toBe(OperationKeys.DELETE);
  });

  it("keeps the route metadata keys", () => {
    expect(RouteKeys).toEqual({
      REFLECT: "ui",
      ROUTES: "uiroutes",
      PAGE: "uipage",
      GUARD: "uiguard",
    });
    expect(RouteActivationHandlerKeys).toEqual({
      canActivate: "uicanactivate",
      canActivateChild: "uicanactivatechild",
      canMatch: "uicanmatch",
      canDeactivate: "uicandeactivate",
    });
    expect(DEFAULT_INHERIT_KEYS).toEqual([
      "blockOperations",
      "canActivate",
      "canDeactivate",
      "runGuardsAndResolvers",
      "requires",
    ]);
  });
});
