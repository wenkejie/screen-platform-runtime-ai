import type { ScreenConfig } from "@screen-platform/protocol";

export const PREVIEW_CONFIG_KEY = "screen-platform.preview-config";
export const PREVIEW_HTML_KEY = "screen-platform.preview-html";
export const PREVIEW_TRANSFER_PREFIX = "screen-platform.preview-transfer.";
export const PREVIEW_CHANGE_EVENT = "screen-platform:preview-change";
export const PREVIEW_BROADCAST_CHANNEL = "screen-platform-preview";

export interface HtmlPreviewState {
  readonly id: string;
  readonly name: string;
  readonly previewUrl: string;
}

export type PreviewTransferPayload =
  | { readonly type: "screen"; readonly config: ScreenConfig }
  | { readonly type: "html"; readonly state: HtmlPreviewState };

/** 仅作变更信号；完整内容以 localStorage 为准，避免 Vue Proxy / 不可克隆值触发 DataCloneError。 */
export type PreviewBroadcastMessage =
  | { readonly type: "screen" }
  | { readonly type: "html" }
  | { readonly type: "clear-html" };

let broadcast: BroadcastChannel | null = null;

function getBroadcast(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (broadcast === null) {
    broadcast = new BroadcastChannel(PREVIEW_BROADCAST_CHANNEL);
  }
  return broadcast;
}

function publishPreviewChange(detail: PreviewBroadcastMessage): void {
  window.dispatchEvent(new CustomEvent(PREVIEW_CHANGE_EVENT, { detail }));
  try {
    getBroadcast()?.postMessage({ type: detail.type });
  } catch {
    // DataCloneError 等不应阻断打开单独预览
  }
}

function mirrorToSession(key: string, value: string | null): void {
  if (value === null) {
    sessionStorage.removeItem(key);
    return;
  }
  sessionStorage.setItem(key, value);
}

/**
 * 跨标签以 localStorage 为准。
 * sessionStorage 仅作「本页、且 local 完全没有预览数据」时的冷启动兜底，
 * 避免单独打开页用过期 session HTML 盖住工作台刚写入的 ScreenConfig。
 */
function readRawPreferringLocal(key: string, oppositeKey: string): string | null {
  const fromLocal = localStorage.getItem(key);
  if (fromLocal !== null) {
    return fromLocal;
  }
  if (localStorage.getItem(oppositeKey) !== null) {
    return null;
  }
  return sessionStorage.getItem(key);
}

function prunePreviewTransfers(keepId?: string): void {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key !== null && key.startsWith(PREVIEW_TRANSFER_PREFIX)) {
      keys.push(key);
    }
  }
  // key 含时间前缀，按字典序近似时间序；丢掉最旧的，始终保留 keepId
  keys.sort();
  const keepKey = keepId === undefined ? null : `${PREVIEW_TRANSFER_PREFIX}${keepId}`;
  const removable = keys.filter((key) => key !== keepKey);
  while (removable.length > 2) {
    const oldest = removable.shift();
    if (oldest === undefined) {
      break;
    }
    localStorage.removeItem(oldest);
  }
}

/** 写入一次性快照，供「单独打开」URL 精确加载当前大屏（不依赖共享 key 竞态）。 */
export function writePreviewTransfer(payload: PreviewTransferPayload): string {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const key = `${PREVIEW_TRANSFER_PREFIX}${id}`;
  localStorage.setItem(key, JSON.stringify(payload));
  prunePreviewTransfers(id);
  if (payload.type === "screen") {
    savePreviewConfig(payload.config);
  } else {
    saveHtmlPreview(payload.state);
  }
  return id;
}

export function readPreviewTransfer(id: string): PreviewTransferPayload | undefined {
  if (id.trim() === "") {
    return undefined;
  }
  const raw = localStorage.getItem(`${PREVIEW_TRANSFER_PREFIX}${id}`);
  if (raw === null) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as PreviewTransferPayload;
    if (parsed.type === "html") {
      const state = parsed.state;
      if (
        state &&
        typeof state.id === "string" &&
        typeof state.name === "string" &&
        typeof state.previewUrl === "string"
      ) {
        return { type: "html", state };
      }
      return undefined;
    }
    if (parsed.type === "screen" && parsed.config && typeof parsed.config === "object") {
      return { type: "screen", config: parsed.config };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function savePreviewConfig(config: ScreenConfig): void {
  const json = JSON.stringify(config);
  localStorage.setItem(PREVIEW_CONFIG_KEY, json);
  mirrorToSession(PREVIEW_CONFIG_KEY, json);
  clearHtmlPreview({ silent: true });
  publishPreviewChange({ type: "screen" });
}

export function saveHtmlPreview(state: HtmlPreviewState): void {
  const json = JSON.stringify(state);
  localStorage.setItem(PREVIEW_HTML_KEY, json);
  mirrorToSession(PREVIEW_HTML_KEY, json);
  localStorage.removeItem(PREVIEW_CONFIG_KEY);
  mirrorToSession(PREVIEW_CONFIG_KEY, null);
  publishPreviewChange({ type: "html" });
}

export function clearHtmlPreview(options?: { readonly silent?: boolean }): void {
  localStorage.removeItem(PREVIEW_HTML_KEY);
  mirrorToSession(PREVIEW_HTML_KEY, null);
  if (options?.silent !== true) {
    publishPreviewChange({ type: "clear-html" });
  }
}

export function readPreviewConfig(): unknown {
  const raw = readRawPreferringLocal(PREVIEW_CONFIG_KEY, PREVIEW_HTML_KEY);
  if (raw === null) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

export function readHtmlPreview(): HtmlPreviewState | undefined {
  const raw = readRawPreferringLocal(PREVIEW_HTML_KEY, PREVIEW_CONFIG_KEY);
  if (raw === null) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as HtmlPreviewState;
    if (
      typeof parsed.id === "string" &&
      typeof parsed.name === "string" &&
      typeof parsed.previewUrl === "string"
    ) {
      return parsed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/** 供单独打开页订阅：storage（跨页写入）+ BroadcastChannel（同构即时）+ 同页自定义事件。 */
export function subscribePreviewChanges(listener: () => void): () => void {
  const onStorage = (event: StorageEvent): void => {
    if (event.key === PREVIEW_CONFIG_KEY || event.key === PREVIEW_HTML_KEY || event.key === null) {
      if (event.key === PREVIEW_CONFIG_KEY || event.key === PREVIEW_HTML_KEY) {
        mirrorToSession(event.key, event.newValue);
      } else {
        mirrorToSession(PREVIEW_CONFIG_KEY, localStorage.getItem(PREVIEW_CONFIG_KEY));
        mirrorToSession(PREVIEW_HTML_KEY, localStorage.getItem(PREVIEW_HTML_KEY));
      }
      listener();
    }
  };
  const onLocal = (): void => {
    listener();
  };
  const onBroadcast = (): void => {
    mirrorToSession(PREVIEW_CONFIG_KEY, localStorage.getItem(PREVIEW_CONFIG_KEY));
    mirrorToSession(PREVIEW_HTML_KEY, localStorage.getItem(PREVIEW_HTML_KEY));
    listener();
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(PREVIEW_CHANGE_EVENT, onLocal);
  const channel = getBroadcast();
  channel?.addEventListener("message", onBroadcast);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PREVIEW_CHANGE_EVENT, onLocal);
    channel?.removeEventListener("message", onBroadcast);
  };
}
