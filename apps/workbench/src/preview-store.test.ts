import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sampleScreen = {
  schemaVersion: "1.0.0",
  id: "demo-screen",
  name: "演示大屏",
  viewport: { width: 1920, height: 1080, scaleMode: "fit" as const },
  theme: { id: "dark", tokens: {} },
  dataSources: [],
  widgets: [],
  interactions: [],
  metadata: {}
};

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

const broadcastPosts: unknown[] = [];

beforeEach(() => {
  broadcastPosts.length = 0;
  vi.stubGlobal("localStorage", createMemoryStorage());
  vi.stubGlobal("sessionStorage", createMemoryStorage());
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      postMessage(data: unknown) {
        structuredClone(data);
        broadcastPosts.push(data);
      }
      close() {}
      addEventListener() {}
      removeEventListener() {}
    }
  );
  vi.stubGlobal("window", {
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {}
  });
  vi.stubGlobal(
    "CustomEvent",
    class {
      constructor(
        public type: string,
        public init?: EventInit & { detail?: unknown }
      ) {}
    }
  );
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preview-store", () => {
  it("prefers localStorage over stale sessionStorage for screen config", async () => {
    const { PREVIEW_CONFIG_KEY, readPreviewConfig } = await import("./preview-store");
    sessionStorage.setItem(PREVIEW_CONFIG_KEY, JSON.stringify({ ...sampleScreen, id: "stale" }));
    localStorage.setItem(PREVIEW_CONFIG_KEY, JSON.stringify({ ...sampleScreen, id: "fresh" }));
    const stored = readPreviewConfig() as { id?: string };
    expect(stored.id).toBe("fresh");
  });

  it("ignores stale session HTML when localStorage has ScreenConfig", async () => {
    const {
      PREVIEW_CONFIG_KEY,
      PREVIEW_HTML_KEY,
      readHtmlPreview,
      readPreviewConfig,
      savePreviewConfig
    } = await import("./preview-store");
    // 模拟单独打开页：本页 session 仍留着旧 HTML，工作台刚把 ScreenConfig 写入 local
    sessionStorage.setItem(
      PREVIEW_HTML_KEY,
      JSON.stringify({
        id: "bdv-030",
        name: "图书 HTML",
        previewUrl: "/template-assets/bdv-030/index.html"
      })
    );
    savePreviewConfig(sampleScreen as never);
    expect(localStorage.getItem(PREVIEW_HTML_KEY)).toBeNull();
    expect(readHtmlPreview()).toBeUndefined();
    expect((readPreviewConfig() as { id?: string }).id).toBe("demo-screen");
    // 即使 session HTML 没清干净（旧标签），只要 local 有 config 也不能读 HTML
    sessionStorage.setItem(
      PREVIEW_HTML_KEY,
      JSON.stringify({
        id: "bdv-030",
        name: "图书 HTML",
        previewUrl: "/template-assets/bdv-030/index.html"
      })
    );
    expect(localStorage.getItem(PREVIEW_CONFIG_KEY)).not.toBeNull();
    expect(readHtmlPreview()).toBeUndefined();
  });

  it("clears screen config when saving html preview", async () => {
    const {
      PREVIEW_CONFIG_KEY,
      PREVIEW_HTML_KEY,
      readHtmlPreview,
      readPreviewConfig,
      saveHtmlPreview,
      savePreviewConfig
    } = await import("./preview-store");
    savePreviewConfig(sampleScreen as never);
    saveHtmlPreview({
      id: "bdv-030",
      name: "图书",
      previewUrl: "/template-assets/bdv-030/index.html?edit=1"
    });
    expect(readPreviewConfig()).toBeUndefined();
    expect(readHtmlPreview()?.id).toBe("bdv-030");
    expect(localStorage.getItem(PREVIEW_CONFIG_KEY)).toBeNull();
    expect(localStorage.getItem(PREVIEW_HTML_KEY)).not.toBeNull();
  });

  it("broadcasts a cloneable signal without ScreenConfig payload", async () => {
    const { savePreviewConfig } = await import("./preview-store");
    const proxied = new Proxy(sampleScreen, {});
    expect(() => savePreviewConfig(proxied as never)).not.toThrow();
    expect(broadcastPosts).toEqual([{ type: "screen" }]);
  });

  it("writePreviewTransfer round-trips the exact screen snapshot", async () => {
    const { readPreviewTransfer, writePreviewTransfer } = await import("./preview-store");
    const id = writePreviewTransfer({ type: "screen", config: sampleScreen as never });
    const transfer = readPreviewTransfer(id);
    expect(transfer?.type).toBe("screen");
    if (transfer?.type === "screen") {
      expect(transfer.config.id).toBe("demo-screen");
    }
  });
});
