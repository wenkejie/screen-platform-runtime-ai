/**
 * HTML 模版模块清单：发现候选容器（不改原 HTML 文件）。
 * 供导入脚本与 Vite mock API 共用。
 */

export const MODULES_SCHEMA_VERSION = "1.0.0" as const;

export type ModuleRole = "panel" | "chart" | "map" | "table" | "kpi" | "text";
export type ModuleStatus = "draft" | "confirmed";

export interface DiscoveredModule {
  readonly id: string;
  readonly label: string;
  readonly selector: string;
  readonly role: ModuleRole;
  readonly status: ModuleStatus;
  readonly fingerprint: string;
}

export interface ModulesDocument {
  readonly schemaVersion: typeof MODULES_SCHEMA_VERSION;
  readonly templateId: string;
  readonly status: "draft" | "confirmed" | "empty";
  readonly generatedAt: string;
  readonly updatedAt?: string;
  readonly modules: readonly DiscoveredModule[];
}

interface RawCandidate {
  readonly start: number;
  readonly end: number;
  readonly score: number;
  readonly tagName: string;
  readonly className: string;
  readonly id: string;
  readonly openTag: string;
  readonly label: string;
  readonly selector: string;
  readonly fingerprint: string;
  readonly snippet: string;
}

const OPEN_TAG_RE = /<(div|section|article|aside|main|li)\b([^>]*?)(\/?)>/gi;
const CLASS_RE = /\bclass\s*=\s*["']([^"']+)["']/i;
const ID_RE = /\bid\s*=\s*["']([^"']+)["']/i;

const ROOT_CLASS_RE = /\b(box|panel|card|module|widget|block)\b/i;
const TITLE_CLASS_RE = /\b(tit|title|hd|header|caption)\b|_title\b/i;
const BODY_CLASS_RE = /\b(boxnav|body|content|con|chart|wrap|main)\b|_chart\b|_con\b/i;
const INNER_ONLY_RE = /\b(boxnav|tit|chart|echart|canvas|map)\b/i;

export function discoverHtmlModules(
  html: string,
  options: { readonly templateId?: string; readonly maxModules?: number } = {}
): ModulesDocument {
  const maxModules = options.maxModules ?? 48;
  const templateId = options.templateId ?? "template";
  const raws = buildRawCandidates(html)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxModules)
    .sort((a, b) => a.start - b.start);

  const modules: DiscoveredModule[] = raws.map((item, index) => ({
    id: `m${String(index + 1).padStart(2, "0")}`,
    label: item.label,
    selector: item.selector,
    role: inferRole(item.className, item.id, item.snippet),
    status: "draft",
    fingerprint: item.fingerprint
  }));

  return {
    schemaVersion: MODULES_SCHEMA_VERSION,
    templateId,
    status: modules.length > 0 ? "draft" : "empty",
    generatedAt: new Date().toISOString(),
    modules
  };
}

export function annotateHtmlWithModules(
  html: string,
  modulesDoc: {
    readonly modules?: ReadonlyArray<{
      readonly id: string;
      readonly fingerprint?: string;
      readonly selector?: string;
      readonly label?: string;
    }>;
  }
): string {
  const saved = Array.isArray(modulesDoc.modules) ? [...modulesDoc.modules] : [];
  if (saved.length === 0) {
    return html;
  }

  const raws = buildRawCandidates(html);
  const usedStarts = new Set<number>();
  const ops: Array<{ index: number; moduleId: string }> = [];

  for (const mod of saved) {
    const raw =
      raws.find((item) => !usedStarts.has(item.start) && mod.fingerprint !== undefined && item.fingerprint === mod.fingerprint) ??
      raws.find((item) => !usedStarts.has(item.start) && mod.selector !== undefined && item.selector === mod.selector) ??
      raws.find((item) => !usedStarts.has(item.start) && mod.label !== undefined && item.label === mod.label);
    if (raw === undefined) {
      continue;
    }
    usedStarts.add(raw.start);
    const occurrence = raws.filter((item) => item.openTag === raw.openTag && item.start <= raw.start).length;
    const index = findNthOccurrence(html, raw.openTag, occurrence);
    if (index < 0) {
      continue;
    }
    ops.push({ index, moduleId: mod.id });
  }

  ops.sort((a, b) => b.index - a.index);
  let out = html;
  for (const op of ops) {
    const end = out.indexOf(">", op.index);
    if (end < 0) {
      continue;
    }
    const tag = out.slice(op.index, end + 1);
    if (/data-bdv-module-id\s*=/.test(tag)) {
      continue;
    }
    const nextTag = tag.endsWith("/>")
      ? `${tag.slice(0, -2)} data-bdv-module-id="${op.moduleId}"/>`
      : `${tag.slice(0, -1)} data-bdv-module-id="${op.moduleId}">`;
    out = out.slice(0, op.index) + nextTag + out.slice(end + 1);
  }
  return out;
}

export function normalizeModulesDocument(
  input: unknown
): { readonly ok: true; readonly value: ModulesDocument } | { readonly ok: false; readonly error: string } {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "modules 必须是对象。" };
  }
  const raw = input as Record<string, unknown>;
  const modulesRaw = raw.modules;
  if (!Array.isArray(modulesRaw)) {
    return { ok: false, error: "缺少 modules 数组。" };
  }
  const modules: DiscoveredModule[] = [];
  for (let i = 0; i < modulesRaw.length; i += 1) {
    const item = modulesRaw[i];
    if (typeof item !== "object" || item === null) {
      return { ok: false, error: `modules[${String(i)}] 非法。` };
    }
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" && row.id.trim() !== "" ? row.id.trim() : `m${String(i + 1)}`;
    const selector = typeof row.selector === "string" ? row.selector.trim() : "";
    if (selector === "") {
      return { ok: false, error: `modules[${String(i)}] 缺少 selector。` };
    }
    const label = typeof row.label === "string" && row.label.trim() !== "" ? row.label.trim() : id;
    const status: ModuleStatus = row.status === "confirmed" ? "confirmed" : "draft";
    const role: ModuleRole =
      row.role === "chart" || row.role === "map" || row.role === "table" || row.role === "kpi" || row.role === "text"
        ? row.role
        : "panel";
    modules.push({
      id,
      label,
      selector,
      role,
      status,
      fingerprint: typeof row.fingerprint === "string" ? row.fingerprint : `auto-${id}`
    });
  }
  const status =
    modules.length === 0
      ? "empty"
      : modules.every((item) => item.status === "confirmed")
        ? "confirmed"
        : "draft";
  return {
    ok: true,
    value: {
      schemaVersion: MODULES_SCHEMA_VERSION,
      templateId: typeof raw.templateId === "string" ? raw.templateId : "",
      status,
      generatedAt: typeof raw.generatedAt === "string" ? raw.generatedAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      modules
    }
  };
}

function buildRawCandidates(html: string): RawCandidate[] {
  const stripped = stripNoise(html);
  const list: RawCandidate[] = [];
  OPEN_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = OPEN_TAG_RE.exec(stripped)) !== null) {
    const tagName = (match[1] ?? "div").toLowerCase();
    const attrs = match[2] ?? "";
    const selfClosing = (match[3] ?? "") === "/" || /\/>$/.test(match[0] ?? "");
    if (selfClosing) {
      continue;
    }
    const start = match.index ?? 0;
    const className = (CLASS_RE.exec(attrs)?.[1] ?? "").trim();
    const id = (ID_RE.exec(attrs)?.[1] ?? "").trim();
    if (INNER_ONLY_RE.test(className) && !ROOT_CLASS_RE.test(className)) {
      continue;
    }
    const snippet = extractElement(stripped, start, tagName);
    if (snippet === undefined || snippet.length < 40 || snippet.length > 120_000) {
      continue;
    }
    const score = scoreModule(className, id, snippet);
    if (score < 60) {
      continue;
    }
    list.push({
      start,
      end: start + snippet.length,
      score,
      tagName,
      className,
      id,
      openTag: match[0] ?? "",
      label: extractLabel(snippet, className, id),
      selector: buildSelector(stripped, start, tagName, className, id),
      fingerprint: fingerprint(snippet),
      snippet
    });
  }
  return dedupeCandidates(list);
}

function stripNoise(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

function extractElement(source: string, start: number, tagName: string): string | undefined {
  const openMatch = source.slice(start).match(/^<([a-zA-Z0-9:-]+)(\s[^>]*)?>/);
  if (openMatch === null) {
    return undefined;
  }
  const rawTag = openMatch[1] ?? tagName;
  const openTag = openMatch[0] ?? "";
  if (openTag.endsWith("/>")) {
    return openTag;
  }
  const openRe = new RegExp(`<${escapeRegExp(rawTag)}\\b[^>]*>`, "gi");
  const closeRe = new RegExp(`</${escapeRegExp(rawTag)}\\s*>`, "gi");
  let depth = 1;
  let index = start + openTag.length;
  while (index < source.length) {
    openRe.lastIndex = index;
    closeRe.lastIndex = index;
    const nextOpen = openRe.exec(source);
    const nextClose = closeRe.exec(source);
    if (nextClose === null) {
      return undefined;
    }
    const openIdx = nextOpen?.index ?? Number.POSITIVE_INFINITY;
    const closeIdx = nextClose.index;
    if (nextOpen !== null && openIdx < closeIdx) {
      if (!(nextOpen[0] ?? "").endsWith("/>")) {
        depth += 1;
      }
      index = openIdx + nextOpen[0].length;
      continue;
    }
    depth -= 1;
    index = closeIdx + nextClose[0].length;
    if (depth === 0) {
      return source.slice(start, index);
    }
  }
  return undefined;
}

function scoreModule(className: string, id: string, snippet: string): number {
  let score = 0;
  if (ROOT_CLASS_RE.test(className)) score += 100;
  if (/\bbox\b/i.test(className)) score += 40;
  if (TITLE_CLASS_RE.test(className)) score -= 40;
  if (hasChildClass(snippet, TITLE_CLASS_RE)) score += 80;
  if (hasChildClass(snippet, BODY_CLASS_RE)) score += 70;
  if (/\bid\s*=\s*["'][^"']*echart/i.test(snippet)) score += 50;
  if (id) score += 20;
  if (/<canvas\b/i.test(snippet)) score += 30;
  if (snippet.length > 40_000) score -= 40;
  if (/\b(main|wrap|container|wrapper|page)\b/i.test(className) && !ROOT_CLASS_RE.test(className)) {
    score -= 30;
  }
  return score;
}

function hasChildClass(snippet: string, re: RegExp): boolean {
  const inner = snippet.replace(/^<[^>]+>/, "");
  for (const item of inner.matchAll(/\bclass\s*=\s*["']([^"']+)["']/gi)) {
    if (re.test(item[1] ?? "")) {
      return true;
    }
  }
  return false;
}

function extractLabel(snippet: string, className: string, id: string): string {
  const titleMatch =
    /<(?:div|h[1-6]|span|p)\b[^>]*\bclass\s*=\s*["'][^"']*\b(?:tit|title|caption)\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|h[1-6]|span|p)>/i.exec(
      snippet
    ) ??
    /<(?:div|h[1-6]|span|p)\b[^>]*\bclass\s*=\s*["'][^"']*_title\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|h[1-6]|span|p)>/i.exec(
      snippet
    );
  if (titleMatch?.[1]) {
    const text = titleMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (text !== "") {
      return text.slice(0, 40);
    }
  }
  const plain = snippet.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (plain !== "") {
    return plain.slice(0, 40);
  }
  if (id) {
    return `#${id}`;
  }
  const first = className.split(/\s+/).filter(Boolean)[0];
  return first ? `.${first}` : "未命名模块";
}

function buildSelector(source: string, start: number, tagName: string, className: string, id: string): string {
  if (id) {
    return `#${cssEscape(id)}`;
  }
  const firstClass = className.split(/\s+/).filter(Boolean)[0];
  if (!firstClass) {
    return tagName;
  }
  const openRe = new RegExp(
    `<${escapeRegExp(tagName)}\\b[^>]*\\bclass\\s*=\\s*["'][^"']*\\b${escapeRegExp(firstClass)}\\b[^"']*["'][^>]*>`,
    "gi"
  );
  let nth = 0;
  let found: RegExpExecArray | null;
  while ((found = openRe.exec(source)) !== null) {
    nth += 1;
    if (found.index === start) {
      break;
    }
  }
  const base = `${tagName}.${cssEscape(firstClass)}`;
  return nth <= 1 ? base : `${base}:nth-of-type(${String(nth)})`;
}

function inferRole(className: string, id: string, snippet: string): ModuleRole {
  const head = className + id + snippet.slice(0, 500);
  if (/map|BMap|amap/i.test(head)) return "map";
  if (/echart|highcharts|chart/i.test(head)) return "chart";
  if (/table|ranking|list/i.test(head)) return "table";
  if (/kpi|num|metric/i.test(className)) return "kpi";
  return "panel";
}

function dedupeCandidates(candidates: readonly RawCandidate[]): RawCandidate[] {
  const sorted = [...candidates].sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: RawCandidate[] = [];
  for (const item of sorted) {
    const parentIdx = kept.findIndex((parent) => item.start >= parent.start && item.end <= parent.end);
    if (parentIdx >= 0) {
      const parent = kept[parentIdx];
      if (
        parent &&
        item.score >= parent.score + 40 &&
        ROOT_CLASS_RE.test(item.className) &&
        !ROOT_CLASS_RE.test(parent.className)
      ) {
        kept[parentIdx] = item;
      }
      continue;
    }
    for (let i = kept.length - 1; i >= 0; i -= 1) {
      const prev = kept[i];
      if (prev && prev.start >= item.start && prev.end <= item.end && prev.score <= item.score) {
        kept.splice(i, 1);
      }
    }
    kept.push(item);
  }
  return kept;
}

function fingerprint(snippet: string): string {
  const normalized = snippet.replace(/\s+/g, " ").trim().slice(0, 240);
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) | 0;
  }
  return `h${(hash >>> 0).toString(16)}`;
}

function findNthOccurrence(haystack: string, needle: string, occurrence: number): number {
  let seen = 0;
  let from = 0;
  while (from < haystack.length) {
    const idx = haystack.indexOf(needle, from);
    if (idx < 0) {
      return -1;
    }
    seen += 1;
    if (seen === occurrence) {
      return idx;
    }
    from = idx + Math.max(1, needle.length);
  }
  return -1;
}

function cssEscape(value: string): string {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
