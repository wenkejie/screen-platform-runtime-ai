export type HistorySource =
  | "generate"
  | "edit"
  | "import"
  | "validate"
  | "restore"
  | "sample"
  | "snapshot"
  | "template";

export interface ScreenHistoryEntry {
  readonly id: string;
  readonly savedAt: string;
  readonly label: string;
  readonly source: HistorySource;
  readonly configJson: string;
}

const HISTORY_KEY = "screen-platform.screen-history";
const MAX_ENTRIES = 20;

export function listHistoryEntries(): readonly ScreenHistoryEntry[] {
  return readAll();
}

export function pushHistoryEntry(input: {
  readonly label: string;
  readonly source: HistorySource;
  readonly config: unknown;
}): ScreenHistoryEntry | undefined {
  let configJson: string;
  try {
    configJson = JSON.stringify(input.config);
  } catch {
    return undefined;
  }

  const entries = [...readAll()];
  const latest = entries[0];
  if (latest !== undefined && latest.configJson === configJson) {
    return latest;
  }

  const entry: ScreenHistoryEntry = {
    id: `${String(Date.now())}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
    label: input.label.trim() === "" ? "未命名大屏" : input.label.trim(),
    source: input.source,
    configJson
  };

  const next = [entry, ...entries].slice(0, MAX_ENTRIES);
  writeAll(next);
  return entry;
}

export function readHistoryEntry(id: string): ScreenHistoryEntry | undefined {
  return readAll().find((entry) => entry.id === id);
}

export function readPreviousHistoryEntry(currentConfig: unknown): ScreenHistoryEntry | undefined {
  let currentJson: string;
  try {
    currentJson = JSON.stringify(currentConfig);
  } catch {
    return undefined;
  }

  const entries = readAll();
  const currentIndex = entries.findIndex((entry) => entry.configJson === currentJson);
  if (currentIndex >= 0) {
    return entries[currentIndex + 1];
  }
  return entries[0];
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}

export function historySourceLabel(source: HistorySource): string {
  switch (source) {
    case "generate":
      return "生成";
    case "edit":
      return "模块编辑";
    case "import":
      return "设计图";
    case "validate":
      return "校验";
    case "restore":
      return "还原";
    case "sample":
      return "样例";
    case "snapshot":
      return "仓库快照";
    case "template":
      return "模版套用";
  }
}

function readAll(): ScreenHistoryEntry[] {
  const raw = localStorage.getItem(HISTORY_KEY);
  if (raw === null) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const entries: ScreenHistoryEntry[] = [];
    for (const item of parsed) {
      if (!isEntry(item)) {
        continue;
      }
      entries.push(item);
    }
    return entries;
  } catch {
    return [];
  }
}

function writeAll(entries: readonly ScreenHistoryEntry[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

function isEntry(value: unknown): value is ScreenHistoryEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.savedAt === "string" &&
    typeof record.label === "string" &&
    typeof record.source === "string" &&
    typeof record.configJson === "string"
  );
}
