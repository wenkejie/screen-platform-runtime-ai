import { describe, expect, it } from "vitest";
import {
  isSafeLibraryId,
  matchesLibraryQuery,
  normalizeLibraryWritePayload,
  slugifyLibraryId
} from "./mock-library-helpers";

describe("mock-library-helpers", () => {
  it("accepts kebab-case ids", () => {
    expect(isSafeLibraryId("operations-overview")).toBe(true);
    expect(isSafeLibraryId("Ops")).toBe(false);
    expect(isSafeLibraryId("运营总览")).toBe(false);
  });

  it("slugifies english names and falls back for chinese-only", () => {
    expect(slugifyLibraryId("Operations Overview")).toBe("operations-overview");
    expect(slugifyLibraryId("  Hello__World  ")).toBe("hello-world");
    expect(slugifyLibraryId("运营总览")).toMatch(/^screen-[a-z0-9]+$/);
  });

  it("normalizes write payload and aligns config id/name", () => {
    const result = normalizeLibraryWritePayload(
      {
        id: "Ops Board",
        name: "运营看板",
        description: "共享模版",
        tags: ["运营", ""],
        config: { schemaVersion: "1.0.0", id: "old", name: "旧名", widgets: [] }
      },
      "fallback"
    );
    expect(result).toEqual({
      id: "ops-board",
      name: "运营看板",
      description: "共享模版",
      tags: ["运营"],
      config: { schemaVersion: "1.0.0", id: "ops-board", name: "运营看板", widgets: [] }
    });
  });

  it("rejects incomplete config payloads", () => {
    const result = normalizeLibraryWritePayload({ id: "x", config: { id: "x" } }, "x");
    expect(result).toEqual({
      error: "config 必须是完整 ScreenConfig（含 schemaVersion、widgets）。"
    });
  });

  it("filters library items by search query", () => {
    const item = {
      id: "operations-overview",
      name: "运营总览",
      description: "柱状图模版",
      tags: ["运营", "示例"]
    };
    expect(matchesLibraryQuery(item, "柱状")).toBe(true);
    expect(matchesLibraryQuery(item, "示例")).toBe(true);
    expect(matchesLibraryQuery(item, "地图")).toBe(false);
  });
});
