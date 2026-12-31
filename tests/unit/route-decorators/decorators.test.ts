/**
 * @module tests/unit/route-decorators/decorators.test
 * @description Unit specs for `@uiroutes`, `@uipage`, `@uiguard` and the route metadata readers.
 * @summary Covers recording under the ui-decorators key layout, declaration order, accumulation
 * of several property decorations on one field, the recorded `design:type`, the slot decorators,
 * and the Decoration-API extensions registered on the route decorator keys.
 */
import { Decoration, DecorationKeys, Metadata, type Constructor } from "@decaf-ts/decoration";
import { uilistmodel, uimodel } from "../../../src/model/decorators";
import * as uidecorators from "../../../src/ui/routes";
import {
  DEFAULT_INHERIT_KEYS,
  RouteActivationHandlerKeys,
  RouteKeys,
} from "../../../src/ui/routes/constants";
import {
  uicanactivate,
  uicanactivatechild,
  uicandeactivate,
  uicanmatch,
  uiguard,
  uipage,
  uiroutes,
} from "../../../src/ui/routes/decorators";
import {
  uiCanActivateChildOf,
  uiCanActivateOf,
  uiCanDeactivateOf,
  uiCanMatchOf,
  uiGuardOf,
  uiPageOf,
  uiPagesOf,
  uiRouteDecorationOf,
  uiRoutePropertiesOf,
  uiRoutesOf,
} from "../../../src/ui/routes/readers";

class PageStub {}

const bGuard = { requires: "admin", roles: ["r1"] };

const activateGuard = (): boolean => true;
const activateChildGuard = (): boolean => true;
const matchGuard = (): boolean => true;
const deactivateGuard = (): boolean => true;
const pageActivateGuard = (): boolean => false;

@uiroutes()
class SlotGuardRoutes {
  @uipage({ path: "stacked" })
  @uicanactivate(activateGuard)
  @uicanactivatechild(activateChildGuard)
  @uicanmatch(matchGuard)
  @uicandeactivate(deactivateGuard)
  stacked!: unknown;

  @uipage({ path: "activate" })
  @uicanactivate(activateGuard)
  activate!: unknown;

  @uipage({ path: "activate-child" })
  @uicanactivatechild(activateChildGuard)
  activateChild!: unknown;

  @uipage({ path: "match" })
  @uicanmatch(matchGuard)
  match!: unknown;

  @uipage({ path: "deactivate" })
  @uicandeactivate(deactivateGuard)
  deactivate!: unknown;

  @uipage({ path: "override", canActivate: [pageActivateGuard] })
  @uicanactivate(activateGuard)
  override!: unknown;
}

@uiroutes()
class DemoRoutes {
  @uipage({ path: "", redirectTo: "b", pathMatch: "full" })
  root!: unknown;

  @uipage({ path: "b", model: "CategoryModel", page: { title: "T" } })
  @uiguard(bGuard)
  b!: PageStub;

  @uipage({ path: "c" })
  c!: unknown;

  @uipage({ path: "d" })
  @uiguard({ roles: ["other"] })
  d!: unknown;
}

@uiroutes()
class LaterRoutes {
  @uipage({ path: "e" })
  @uiguard({ requires: "later" })
  e!: unknown;
}

describe("@uiroutes / @uipage / @uiguard metadata", () => {
  it("records the class decoration under ui.uiroutes", () => {
    expect(RouteKeys.REFLECT).toBe("ui");
    expect(uiRoutesOf(DemoRoutes)).toEqual({ name: "DemoRoutes", props: undefined });
    expect(Metadata.get(DemoRoutes, Metadata.key("ui", "uiroutes"))).toBeDefined();
  });

  it("records each field under ui.properties.<prop>.uipage in declaration order", () => {
    expect(uiRoutePropertiesOf(DemoRoutes)).toEqual(["root", "b", "c", "d"]);
    expect(Metadata.get(DemoRoutes, Metadata.key("ui", DecorationKeys.PROPERTIES, "b", "uipage"))).toEqual(
      uiPageOf(DemoRoutes, "b")
    );
  });

  it("accumulates other property decorations beside uipage on the same field", () => {
    const all = uiRouteDecorationOf(DemoRoutes, "b");
    expect(Object.keys(all).sort()).toEqual(["uiguard", "uipage"]);
    expect(uiRouteDecorationOf(DemoRoutes, "b", "uiguard")).toEqual({ props: bGuard, inheritKeys: true });
  });

  it("returns { prop, config, type } with the design:type of each field", () => {
    const entries = uiPagesOf(DemoRoutes);
    expect(entries.map((entry) => entry.prop)).toEqual(["root", "b", "c", "d"]);
    expect(entries[1].type).toBe(PageStub);
    expect(entries[2].type).toBe(Object);
  });

  it("uiroutes lowercase: exports uiroutes, not UiRoutes", () => {
    expect(typeof uidecorators.uiroutes).toBe("function");
    expect("UiRoutes" in uidecorators).toBe(false);
    expect("UiRouteKeys" in uidecorators).toBe(false);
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
  });

  it("uiguard records config beside uipage, unchanged, at ui.properties.<prop>.uiguard", () => {
    const recorded = uiGuardOf(DemoRoutes, "b");
    expect(recorded).toEqual({ props: bGuard, inheritKeys: true });
    expect(Metadata.get(DemoRoutes, Metadata.key("ui", DecorationKeys.PROPERTIES, "b", "uiguard"))).toEqual({
      props: bGuard,
      inheritKeys: true,
    });
    expect(uiPageOf(DemoRoutes, "b")?.path).toBe("b");
    expect(uiGuardOf(DemoRoutes, "c")).toBeUndefined();
    // Several guarded fields and classes keep their own configs (no args leaking through Decoration).
    expect(uiGuardOf(DemoRoutes, "d")).toEqual({ props: { roles: ["other"] }, inheritKeys: true });
    expect(uiGuardOf(LaterRoutes, "e")).toEqual({ props: { requires: "later" }, inheritKeys: true });
    expect(uiGuardOf(DemoRoutes, "b")).toEqual({ props: bGuard, inheritKeys: true });
  });

  it("keeps stacked slot metadata distinct and readable", () => {
    const decorations = uiRouteDecorationOf(SlotGuardRoutes, "stacked") as Record<string, unknown>;
    expect(Object.keys(decorations).sort()).toEqual([
      "uicanactivate",
      "uicanactivatechild",
      "uicandeactivate",
      "uicanmatch",
      "uipage",
    ]);
    expect(decorations["uicanactivate"]).toBe(activateGuard);
    expect(decorations["uicanactivatechild"]).toBe(activateChildGuard);
    expect(decorations["uicanmatch"]).toBe(matchGuard);
    expect(decorations["uicandeactivate"]).toBe(deactivateGuard);
  });

  it("each slot decorator writes only its slot", () => {
    expect(uiCanActivateOf(SlotGuardRoutes, "activate")).toBe(activateGuard);
    expect(uiCanActivateChildOf(SlotGuardRoutes, "activate")).toBeUndefined();
    expect(uiCanMatchOf(SlotGuardRoutes, "activate")).toBeUndefined();
    expect(uiCanDeactivateOf(SlotGuardRoutes, "activate")).toBeUndefined();

    expect(uiCanActivateOf(SlotGuardRoutes, "activateChild")).toBeUndefined();
    expect(uiCanActivateChildOf(SlotGuardRoutes, "activateChild")).toBe(activateChildGuard);

    expect(uiCanMatchOf(SlotGuardRoutes, "match")).toBe(matchGuard);
    expect(uiCanDeactivateOf(SlotGuardRoutes, "deactivate")).toBe(deactivateGuard);

    // The slot decorator writes its own key over a page passthrough.
    expect(uiCanActivateOf(SlotGuardRoutes, "override")).toBe(activateGuard);
    expect(uiPageOf(SlotGuardRoutes, "override")?.canActivate).toEqual([pageActivateGuard]);
  });

  it("typed slot decorators are exported and accept guard handlers", () => {
    const exported = uidecorators as Record<string, unknown>;
    expect(typeof exported["uicanactivate"]).toBe("function");
    expect(typeof exported["uicanactivatechild"]).toBe("function");
    expect(typeof exported["uicanmatch"]).toBe("function");
    expect(typeof exported["uicandeactivate"]).toBe("function");

    class GuardClass {
      canActivate(): boolean {
        return true;
      }
    }

    expect(() => uicanactivate(activateGuard)).not.toThrow();
    expect(() => uicanactivatechild(activateChildGuard)).not.toThrow();
    expect(() => uicanmatch(matchGuard)).not.toThrow();
    expect(() => uicandeactivate(deactivateGuard)).not.toThrow();
    expect(() => uicanactivate(GuardClass)).not.toThrow();
  });

  it("leaves undecorated classes without metadata", () => {
    class Plain {}
    expect(uiRoutesOf(Plain)).toBeUndefined();
    expect(uiPagesOf(Plain)).toEqual([]);
  });

  it("exports DEFAULT_INHERIT_KEYS and model route decorators", () => {
    expect(DEFAULT_INHERIT_KEYS).toContain("blockOperations");
    expect(typeof uimodel).toBe("function");
    expect(typeof uilistmodel).toBe("function");
  });
});

type DecorationRegistryEntry = { decorators?: Set<unknown>; extras?: Set<unknown> };
type DecorationRegistry = Record<string, Record<string, DecorationRegistryEntry>>;

const decorationRegistry = (Decoration as unknown as { decorators: DecorationRegistry }).decorators;

function snapshotDecorationRegistry(): DecorationRegistry {
  return Object.fromEntries(
    Object.entries(decorationRegistry).map(([key, flavours]) => [
      key,
      Object.fromEntries(
        Object.entries(flavours).map(([flavour, entry]) => [
          flavour,
          { decorators: entry.decorators, extras: entry.extras },
        ])
      ),
    ])
  );
}

function restoreDecorationRegistry(snapshot: DecorationRegistry): void {
  for (const key of Object.keys(decorationRegistry)) delete decorationRegistry[key];
  for (const [key, flavours] of Object.entries(snapshot)) {
    decorationRegistry[key] = {};
    for (const [flavour, entry] of Object.entries(flavours)) {
      decorationRegistry[key][flavour] = {
        ...(entry.decorators ? { decorators: entry.decorators } : {}),
        ...(entry.extras ? { extras: entry.extras } : {}),
      };
    }
  }
}

describe("Decoration-API extensions", () => {
  let registrySnapshot: DecorationRegistry;

  beforeEach(() => {
    registrySnapshot = snapshotDecorationRegistry();
  });

  afterEach(() => {
    restoreDecorationRegistry(registrySnapshot);
  });

  it("runs a @uiroutes extension with the original args, after base metadata, preserving it", () => {
    const observed: { args: unknown[]; base: unknown }[] = [];
    const extension =
      (...args: unknown[]) =>
      (target: object) => {
        observed.push({ args, base: uiRoutesOf(target as Constructor<unknown>) });
      };
    Decoration.for(RouteKeys.ROUTES).extend({ decorator: extension }).apply();

    const props = { source: "uiroutes-extension" };
    @uiroutes(props)
    class ExtendedRoutes {
      @uipage({ path: "extended" })
      extended!: unknown;
    }

    expect(observed).toEqual([
      { args: [props], base: { name: "ExtendedRoutes", props: { source: "uiroutes-extension" } } },
    ]);
    expect(uiRoutesOf(ExtendedRoutes)).toEqual({ name: "ExtendedRoutes", props: { source: "uiroutes-extension" } });
  });

  it("runs a @uipage extension with the original args, after base metadata, preserving it", () => {
    const observed: { args: unknown[]; base: unknown }[] = [];
    const extension =
      (...args: unknown[]) =>
      (target: object, propertyKey?: string | symbol) => {
        const owner = target.constructor as Constructor<unknown>;
        observed.push({ args, base: uiPageOf(owner, String(propertyKey)) });
      };
    Decoration.for(RouteKeys.PAGE).extend({ decorator: extension }).apply();

    const config = { path: "extended-page" };
    @uiroutes()
    class ExtendedPages {
      @uipage(config)
      page!: unknown;
    }

    expect(observed).toEqual([{ args: [config], base: { path: "extended-page" } }]);
    expect(uiPageOf(ExtendedPages, "page")).toEqual({ path: "extended-page" });
  });

  it("runs a @uiguard extension with the original args, after base metadata, preserving it", () => {
    const observed: { args: unknown[]; base: unknown }[] = [];
    const extension =
      (...args: unknown[]) =>
      (target: object, propertyKey?: string | symbol) => {
        const owner = target.constructor as Constructor<unknown>;
        observed.push({ args, base: uiGuardOf(owner, String(propertyKey)) });
      };
    Decoration.for(RouteKeys.GUARD).extend({ decorator: extension }).apply();

    const guardConfig = { requires: "extended.read", roles: ["admin"] };
    @uiroutes()
    class ExtendedGuards {
      @uipage({ path: "guarded" })
      @uiguard(guardConfig, false)
      guarded!: unknown;
    }

    expect(observed).toEqual([
      {
        args: [guardConfig, false, {}],
        base: { props: { requires: "extended.read", roles: ["admin"] }, inheritKeys: false },
      },
    ]);
    expect(uiGuardOf(ExtendedGuards, "guarded")).toEqual({
      props: { requires: "extended.read", roles: ["admin"] },
      inheritKeys: false,
    });
  });

  it("runs the @uiguard extension for every slot decorator with the delegated args, after base metadata", () => {
    const observed: { args: unknown[]; decoration: unknown }[] = [];
    const extension =
      (...args: unknown[]) =>
      (target: object, propertyKey?: string | symbol) => {
        const owner = target.constructor as Constructor<unknown>;
        observed.push({ args, decoration: uiRouteDecorationOf(owner, String(propertyKey)) });
      };
    Decoration.for(RouteKeys.GUARD).extend({ decorator: extension }).apply();

    @uiroutes()
    class SlotExtendedRoutes {
      @uicanactivate(activateGuard)
      activate!: unknown;

      @uicanactivatechild(activateChildGuard)
      activateChild!: unknown;

      @uicanmatch(matchGuard)
      match!: unknown;

      @uicandeactivate(deactivateGuard)
      deactivate!: unknown;
    }

    expect(observed).toEqual([
      {
        args: [undefined, true, { canActivate: activateGuard }],
        decoration: { uicanactivate: activateGuard },
      },
      {
        args: [undefined, true, { canActivateChild: activateChildGuard }],
        decoration: { uicanactivatechild: activateChildGuard },
      },
      {
        args: [undefined, true, { canMatch: matchGuard }],
        decoration: { uicanmatch: matchGuard },
      },
      {
        args: [undefined, true, { canDeactivate: deactivateGuard }],
        decoration: { uicandeactivate: deactivateGuard },
      },
    ]);
    expect(uiRouteDecorationOf(SlotExtendedRoutes, "activate", RouteActivationHandlerKeys.canActivate)).toBe(
      activateGuard
    );
    expect(uiRouteDecorationOf(SlotExtendedRoutes, "activateChild", RouteActivationHandlerKeys.canActivateChild)).toBe(
      activateChildGuard
    );
    expect(uiRouteDecorationOf(SlotExtendedRoutes, "match", RouteActivationHandlerKeys.canMatch)).toBe(matchGuard);
    expect(uiRouteDecorationOf(SlotExtendedRoutes, "deactivate", RouteActivationHandlerKeys.canDeactivate)).toBe(
      deactivateGuard
    );
  });

  it("keeps extensions across subsequent decorator calls and .define() registrations", () => {
    const routeRuns: { args: unknown[]; base: unknown }[] = [];
    const pageRuns: { args: unknown[]; base: unknown }[] = [];
    const guardRuns: { args: unknown[]; base: unknown }[] = [];

    Decoration.for(RouteKeys.ROUTES)
      .extend({
        decorator:
          (...args: unknown[]) =>
          (target: object) => {
            routeRuns.push({ args, base: uiRoutesOf(target as Constructor<unknown>) });
          },
      })
      .apply();
    Decoration.for(RouteKeys.PAGE)
      .extend({
        decorator:
          (...args: unknown[]) =>
          (target: object, propertyKey?: string | symbol) => {
            const owner = target.constructor as Constructor<unknown>;
            pageRuns.push({ args, base: uiPageOf(owner, String(propertyKey)) });
          },
      })
      .apply();
    Decoration.for(RouteKeys.GUARD)
      .extend({
        decorator:
          (...args: unknown[]) =>
          (target: object, propertyKey?: string | symbol) => {
            const owner = target.constructor as Constructor<unknown>;
            guardRuns.push({ args, base: uiGuardOf(owner, String(propertyKey)) });
          },
      })
      .apply();

    const firstRoutes = uiroutes({ source: "first" });
    const firstPage = uipage({ path: "first" });
    const firstGuard = uiguard({ requires: "first" });
    @firstRoutes
    class FirstRoutes {
      @firstPage
      @firstGuard
      first!: unknown;
    }

    const secondRoutes = uiroutes({ source: "second" });
    const secondPage = uipage({ path: "second" });
    const secondGuard = uiguard({ requires: "second" });
    @secondRoutes
    class SecondRoutes {
      @secondPage
      @secondGuard
      second!: unknown;
    }

    expect(routeRuns).toEqual([
      { args: [{ source: "first" }], base: { name: "FirstRoutes", props: { source: "first" } } },
      { args: [{ source: "second" }], base: { name: "SecondRoutes", props: { source: "second" } } },
    ]);
    expect(pageRuns).toEqual([
      { args: [{ path: "first" }], base: { path: "first" } },
      { args: [{ path: "second" }], base: { path: "second" } },
    ]);
    expect(guardRuns).toEqual([
      { args: [{ requires: "first" }, true, {}], base: { props: { requires: "first" }, inheritKeys: true } },
      { args: [{ requires: "second" }, true, {}], base: { props: { requires: "second" }, inheritKeys: true } },
    ]);
    expect(uiRoutesOf(FirstRoutes)).toEqual({ name: "FirstRoutes", props: { source: "first" } });
    expect(uiPageOf(FirstRoutes, "first")).toEqual({ path: "first" });
    expect(uiGuardOf(FirstRoutes, "first")).toEqual({ props: { requires: "first" }, inheritKeys: true });
    expect(uiRoutesOf(SecondRoutes)).toEqual({ name: "SecondRoutes", props: { source: "second" } });
    expect(uiPageOf(SecondRoutes, "second")).toEqual({ path: "second" });
    expect(uiGuardOf(SecondRoutes, "second")).toEqual({ props: { requires: "second" }, inheritKeys: true });
  });
});
