/**
 * @module ui-decorators/tests/unit/plugin/decorators.test
 * @summary Unit coverage for the DOM-free plugin contribution decorators:
 * metadata registration for `@panel`/`@page`/`@flow`/`@theme`/`@locale`,
 * id/component derivation, accumulation, re-decoration, inheritance, kind
 * filtering and the invalid-argument rejection paths. Tests import the source
 * tree directly; no `src/` file is touched.
 */

import { it } from "@decaf-ts/for-testing";
import {
  collectPluginContributions as collect,
  flow,
  getPluginContributions,
  isPluginDecorated,
  locale,
  page,
  panel,
  theme,
  PluginError,
} from "../../../src/plugin";
import type {
  FlowOptions,
  LocaleOptions,
  PageOptions,
  PanelOptions,
  ThemeOptions,
} from "../../../src/plugin";
import type { FlowPhase, PanelLayer } from "../../../src/plugin";

describe("plugin decorators", () => {
  describe("@panel", () => {
    @panel({
      id: "side-nav",
      slot: "sidebar",
      title: "Navigation",
      order: 1,
      weight: 2,
      width: "md",
      layer: "over",
      position: { top: 4, right: 0 },
      z: 10,
      collapsible: true,
      movable: true,
      pointerEvents: "auto",
      props: { variant: "compact" },
    })
    class PanelTarget {}

    it("writes a panel contribution readable through collect/get", () => {
      const all = collect(PanelTarget);
      expect(all).toHaveLength(1);

      const [contribution] = all;
      expect(contribution.kind).toBe("panel");
      expect(contribution.id).toBe("side-nav");
      expect(contribution).toMatchObject({
        slot: "sidebar",
        title: "Navigation",
        order: 1,
        weight: 2,
        width: "md",
        layer: "over",
        position: { top: 4, right: 0 },
        z: 10,
        collapsible: true,
        movable: true,
        pointerEvents: "auto",
        props: { variant: "compact" },
      });

      const panels = getPluginContributions(PanelTarget, "panel");
      expect(panels).toHaveLength(1);
      expect(panels[0].id).toBe("side-nav");
      expect(getPluginContributions(PanelTarget, "page")).toEqual([]);
    });

    it("defaults component to the decorated class name", () => {
      const [contribution] = collect(PanelTarget);
      expect(contribution.component).toBe("PanelTarget");
    });
  });

  describe("@page", () => {
    @page({ path: "/settings/profile", title: "Profile" })
    class PageTarget {}

    it("derives id from path when id is omitted", () => {
      const [contribution] = collect(PageTarget);
      expect(contribution.kind).toBe("page");
      expect(contribution.id).toBe("/settings/profile");
      expect(contribution).toMatchObject({
        path: "/settings/profile",
        title: "Profile",
        component: "PageTarget",
      });
    });

    it("keeps an explicit id over the path-derived one", () => {
      @page({ id: "profile-page", path: "/settings/profile" })
      class ExplicitPageTarget {}

      const [contribution] = collect(ExplicitPageTarget);
      expect(contribution.id).toBe("profile-page");
      expect(contribution.path).toBe("/settings/profile");
    });
  });

  describe("@flow", () => {
    @flow({ phase: "boot-after", order: 3 })
    class FlowTarget {}

    it("derives a stable id and defaults component to the class name", () => {
      const [contribution] = collect(FlowTarget);
      expect(contribution.kind).toBe("flow");
      expect(contribution.id).toBe("boot-after:FlowTarget");
      expect(contribution).toMatchObject({
        phase: "boot-after",
        order: 3,
        component: "FlowTarget",
      });

      const again = getPluginContributions(FlowTarget, "flow");
      expect(again[0].id).toBe("boot-after:FlowTarget");
    });

    it("honours an explicit id", () => {
      @flow({ id: "seed-data", phase: "boot-after" })
      class ExplicitFlowTarget {}

      const [contribution] = collect(ExplicitFlowTarget);
      expect(contribution.id).toBe("seed-data");
    });
  });

  describe("@theme and @locale", () => {
    @theme({ name: "midnight", stylesheets: ["a.css", "b.css"] })
    class ThemeTarget {}

    @locale({ namespace: "app", files: ["en.json", "pt.json"] })
    class LocaleTarget {}

    it("registers a theme and derives id from name", () => {
      const [contribution] = collect(ThemeTarget);
      expect(contribution).toEqual({
        kind: "theme",
        id: "midnight",
        name: "midnight",
        stylesheets: ["a.css", "b.css"],
      });
    });

    it("registers a locale namespace and derives id from namespace", () => {
      const [contribution] = collect(LocaleTarget);
      expect(contribution).toEqual({
        kind: "locale",
        id: "app",
        namespace: "app",
        files: ["en.json", "pt.json"],
      });
    });

    it("honours explicit theme/locale ids", () => {
      @theme({ id: "night", name: "midnight", stylesheets: ["a.css"] })
      class ExplicitThemeTarget {}

      @locale({ id: "translations", namespace: "app", files: ["en.json"] })
      class ExplicitLocaleTarget {}

      expect(collect(ExplicitThemeTarget)[0].id).toBe("night");
      expect(collect(ExplicitLocaleTarget)[0].id).toBe("translations");
    });
  });

  describe("accumulation and re-decoration", () => {
    @panel({ id: "copy-source", slot: "copy-slot" })
    class CopySourceTarget {}

    it("accumulates multiple decorators on one class", () => {
      @panel({ id: "p1", slot: "a" })
      @page({ path: "/one" })
      @flow({ phase: "boot-before" })
      @theme({ name: "t1", stylesheets: ["x.css"] })
      @locale({ namespace: "n1", files: ["en.json"] })
      class MultiTarget {}

      const all = collect(MultiTarget);
      expect(all).toHaveLength(5);
      expect(all.map((entry) => entry.kind).sort()).toEqual([
        "flow",
        "locale",
        "page",
        "panel",
        "theme",
      ]);
    });

    it("replaces rather than duplicates the same kind+id", () => {
      @panel({ id: "dup", slot: "second-slot", title: "Second" })
      @panel({ id: "dup", slot: "first-slot", title: "First" })
      class ReDecoratedTarget {}

      const panels = getPluginContributions(ReDecoratedTarget, "panel");
      expect(panels).toHaveLength(1);
      expect(panels[0].slot).toBe("second-slot");
      expect(panels[0].title).toBe("Second");
    });

    it("keeps different ids for the same kind", () => {
      @panel({ id: "left", slot: "sidebar" })
      @panel({ id: "right", slot: "sidebar" })
      class TwoPanelsTarget {}

      const panels = getPluginContributions(TwoPanelsTarget, "panel");
      expect(panels.map((entry) => entry.id).sort()).toEqual(["left", "right"]);
    });

    it("returns a defensive copy from collectPluginContributions", () => {
      const first = collect(CopySourceTarget);
      first.pop();
      expect(collect(CopySourceTarget)).toHaveLength(1);
    });
  });

  describe("isPluginDecorated and inheritance", () => {
    @panel({ id: "base-panel", slot: "base-slot" })
    class BasePanelTarget {}

    class UndecoratedTarget {}

    class InheritingTarget extends BasePanelTarget {}

    @page({ path: "/child" })
    class DecoratedChildTarget extends BasePanelTarget {}

    it("reports whether a target carries plugin contributions", () => {
      expect(isPluginDecorated(UndecoratedTarget)).toBe(false);
      expect(isPluginDecorated(BasePanelTarget)).toBe(true);
    });

    it("lets an undecorated subclass inherit the base contributions", () => {
      const inherited = collect(InheritingTarget);
      expect(inherited).toHaveLength(1);
      expect(inherited[0].id).toBe("base-panel");
      expect(isPluginDecorated(InheritingTarget)).toBe(true);
    });

    it("accumulates base contributions into a decorated subclass", () => {
      const all = collect(DecoratedChildTarget);
      expect(all.map((entry) => entry.kind).sort()).toEqual(["page", "panel"]);
      expect(
        getPluginContributions(DecoratedChildTarget, "panel").map(
          (entry) => entry.id
        )
      ).toEqual(["base-panel"]);
      expect(
        getPluginContributions(DecoratedChildTarget, "page")[0].id
      ).toBe("/child");
    });

    it("reads contributions from an instance as well as its constructor", () => {
      const instance = new BasePanelTarget();
      expect(collect(instance)).toEqual(collect(BasePanelTarget));
    });
  });

  describe("invalid arguments throw PluginError", () => {
    const PanelInvalidCases: Array<[string, PanelOptions]> = [
      ["empty id", { id: "", slot: "s" }],
      ["whitespace id", { id: "   ", slot: "s" }],
      ["non-string id", { id: 1 as unknown as string, slot: "s" }],
      ["empty slot", { id: "p", slot: "" }],
      ["unknown layer", { id: "p", slot: "s", layer: "bogus" as unknown as PanelLayer }],
      ["non-number order", { id: "p", slot: "s", order: "1" as unknown as number }],
      ["NaN weight", { id: "p", slot: "s", weight: Number.NaN }],
      [
        "non-number position",
        { id: "p", slot: "s", position: { top: "0" as unknown as number } },
      ],
    ];

    it.each(PanelInvalidCases)("@panel rejects %s", (_label, options) => {
      expect(() => panel(options)(class InvalidPanelTarget {})).toThrow(
        PluginError
      );
    });

    const PageInvalidCases: Array<[string, PageOptions]> = [
      ["empty path", { path: "" }],
      ["whitespace path", { path: "   " }],
      ["non-string path", { path: 7 as unknown as string }],
      ["empty explicit id", { id: "", path: "/ok" }],
    ];

    it.each(PageInvalidCases)("@page rejects %s", (_label, options) => {
      expect(() => page(options)(class InvalidPageTarget {})).toThrow(
        PluginError
      );
    });

    const FlowInvalidCases: Array<[string, FlowOptions]> = [
      ["unknown phase", { phase: "nope" as unknown as FlowPhase }],
      ["empty phase", { phase: "" as unknown as FlowPhase }],
      ["empty explicit id", { id: "", phase: "boot-after" }],
      ["non-number order", { phase: "boot-after", order: "1" as unknown as number }],
    ];

    it.each(FlowInvalidCases)("@flow rejects %s", (_label, options) => {
      expect(() => flow(options)(class InvalidFlowTarget {})).toThrow(
        PluginError
      );
    });

    const ThemeInvalidCases: Array<[string, ThemeOptions]> = [
      ["empty name", { name: "", stylesheets: ["a.css"] }],
      ["empty stylesheets array", { name: "t", stylesheets: [] }],
      ["non-array stylesheets", { name: "t", stylesheets: "a.css" as unknown as string[] }],
      ["empty stylesheet entry", { name: "t", stylesheets: ["a.css", ""] }],
      ["empty explicit id", { id: "", name: "t", stylesheets: ["a.css"] }],
    ];

    it.each(ThemeInvalidCases)("@theme rejects %s", (_label, options) => {
      expect(() => theme(options)(class InvalidThemeTarget {})).toThrow(
        PluginError
      );
    });

    const LocaleInvalidCases: Array<[string, LocaleOptions]> = [
      ["empty namespace", { namespace: "", files: ["en.json"] }],
      ["empty files array", { namespace: "n", files: [] }],
      ["non-array files", { namespace: "n", files: "en.json" as unknown as string[] }],
      ["empty file entry", { namespace: "n", files: ["en.json", ""] }],
      ["empty explicit id", { id: "", namespace: "n", files: ["en.json"] }],
    ];

    it.each(LocaleInvalidCases)("@locale rejects %s", (_label, options) => {
      expect(() => locale(options)(class InvalidLocaleTarget {})).toThrow(
        PluginError
      );
    });
  });
});
