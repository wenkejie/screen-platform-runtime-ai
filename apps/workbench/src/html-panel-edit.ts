export interface HtmlPanelSelection {
  readonly panelId: string;
  readonly tagName: string;
  readonly id: string;
  readonly className: string;
  readonly selector: string;
  readonly textPreview: string;
  readonly outerHTML: string;
  /** 在源码中定位到的原始片段（用于精确替换） */
  readonly sourceSnippet: string;
}

export interface HtmlStyleContext {
  readonly stack: readonly string[];
  readonly cssDigest: string;
  readonly entryPath: string;
  readonly loadedAt: string;
}

const STACK_RULES: Array<{ name: string; pattern: RegExp }> = [
  { name: "jQuery", pattern: /jquery/i },
  { name: "ECharts", pattern: /echarts/i },
  { name: "Highcharts", pattern: /highcharts/i },
  { name: "Bootstrap", pattern: /bootstrap/i },
  { name: "Layui", pattern: /layui/i },
  { name: "Vue", pattern: /\bvue\b/i },
  { name: "BaiduMap", pattern: /BMap|api\.map\.baidu/i },
  { name: "particles.js", pattern: /particles/i }
];

export function detectTechStack(sources: readonly string[]): string[] {
  const hay = sources.join("\n");
  const found: string[] = [];
  for (const rule of STACK_RULES) {
    if (rule.pattern.test(hay)) {
      found.push(rule.name);
    }
  }
  return found;
}

export function buildCssDigest(files: ReadonlyArray<{ path: string; content: string }>, limit = 9000): string {
  const preferred = [...files].sort((a, b) => scoreCssPath(b.path) - scoreCssPath(a.path));
  const chunks: string[] = [];
  let used = 0;
  for (const file of preferred) {
    if (used >= limit) {
      break;
    }
    const remain = limit - used;
    const body = file.content.slice(0, remain);
    chunks.push(`/* ${file.path} */\n${body}`);
    used += body.length;
  }
  return chunks.join("\n\n");
}

function scoreCssPath(filePath: string): number {
  const name = filePath.toLowerCase();
  if (/(^|\/)index\.css$/.test(name)) return 100;
  if (/(^|\/)main\.css$/.test(name)) return 90;
  if (/(^|\/)style\.css$/.test(name)) return 80;
  if (name.endsWith(".css")) return 50;
  return 0;
}

export function normalizeHtmlSnippet(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

/**
 * 在源码中定位板块片段。
 * 模块基准多为 `.box > .tit + .boxnav`：优先 id，再按子节点 id / 标题文本区分多个同名 .box。
 */
export function locatePanelSnippet(
  source: string,
  panel: {
    readonly id: string;
    readonly className: string;
    readonly tagName: string;
    readonly textPreview: string;
    readonly outerHTML: string;
  }
): string | undefined {
  if (panel.id.trim() !== "") {
    const byId = matchTagByAttribute(source, panel.tagName, "id", panel.id);
    if (byId !== undefined) {
      return byId;
    }
  }

  const classes = panel.className
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const primaryClass = classes[0] ?? "";
  const childId = extractChildId(panel.outerHTML);

  if (primaryClass !== "") {
    const candidates = matchAllTagsByClass(source, panel.tagName, primaryClass);
    if (candidates.length === 1) {
      return candidates[0];
    }
    if (candidates.length > 1) {
      if (childId !== undefined) {
        const byNested = candidates.find(
          (item) => item.includes(`id="${childId}"`) || item.includes(`id='${childId}'`)
        );
        if (byNested !== undefined) {
          return byNested;
        }
      }
      const preview = panel.textPreview.trim();
      if (preview !== "") {
        const needle = preview.slice(0, 20);
        const byText = candidates.find((item) => normalizeHtmlSnippet(item).includes(needle));
        if (byText !== undefined) {
          return byText;
        }
      }
    }
  } else if (childId !== undefined) {
    const byChild = matchAncestorByChildId(source, panel.tagName, childId, primaryClass);
    if (byChild !== undefined) {
      return byChild;
    }
  }

  const needle = normalizeHtmlSnippet(panel.outerHTML).slice(0, 180);
  if (needle.length < 20) {
    return fuzzyFindByOpenTag(source, panel);
  }
  const normalizedSource = normalizeHtmlSnippet(source);
  const index = normalizedSource.indexOf(needle.slice(0, Math.min(120, needle.length)));
  if (index < 0) {
    return fuzzyFindByOpenTag(source, panel);
  }
  return fuzzyFindByOpenTag(source, panel);
}

function extractChildId(outerHTML: string): string | undefined {
  const match = /\bid\s*=\s*["']([^"']+)["']/i.exec(outerHTML);
  // 跳过最外层自身 id：只取第一个内层出现；若 outer 以带 id 的开标签开始则取第二个
  if (match === null) {
    return undefined;
  }
  const openEnd = outerHTML.indexOf(">");
  if (openEnd > 0 && (match.index ?? 0) < openEnd) {
    const next = /\bid\s*=\s*["']([^"']+)["']/gi;
    next.lastIndex = openEnd;
    const inner = next.exec(outerHTML);
    return inner?.[1];
  }
  return match[1];
}

function matchAncestorByChildId(
  source: string,
  tagName: string,
  childId: string,
  preferredClass: string
): string | undefined {
  const childOpen = new RegExp(
    `<([a-zA-Z0-9:-]+)\\b[^>]*\\bid\\s*=\\s*["']${escapeRegExp(childId)}["'][^>]*>`,
    "i"
  ).exec(source);
  if (childOpen === null || childOpen.index === undefined) {
    return undefined;
  }
  const before = source.slice(0, childOpen.index);
  const openRe = new RegExp(`<${escapeRegExp(tagName)}\\b[^>]*>`, "gi");
  const opens: number[] = [];
  let found: RegExpExecArray | null = null;
  while ((found = openRe.exec(before)) !== null) {
    if (found.index !== undefined) {
      opens.push(found.index);
    }
  }
  // 从近到远找：能包住子节点、且（若有）带目标 class 的祖先
  for (let i = opens.length - 1; i >= 0; i -= 1) {
    const start = opens[i];
    if (start === undefined) {
      continue;
    }
    const snippet = extractElementFrom(source, start, tagName);
    if (snippet === undefined) {
      continue;
    }
    if (!(snippet.includes(`id="${childId}"`) || snippet.includes(`id='${childId}'`))) {
      continue;
    }
    if (preferredClass === "" || new RegExp(`\\bclass\\s*=\\s*["'][^"']*\\b${escapeRegExp(preferredClass)}\\b`, "i").test(snippet.slice(0, 200))) {
      return snippet;
    }
  }
  return undefined;
}

function matchAllTagsByClass(source: string, tagName: string, className: string): string[] {
  if (className === "") {
    return [];
  }
  const re = new RegExp(
    `<${escapeRegExp(tagName)}\\b[^>]*\\bclass\\s*=\\s*["'][^"']*\\b${escapeRegExp(className)}\\b[^"']*["'][^>]*>`,
    "gi"
  );
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    if (match.index === undefined) {
      continue;
    }
    const snippet = extractElementFrom(source, match.index, tagName);
    if (snippet !== undefined) {
      results.push(snippet);
    }
  }
  return results;
}

function matchTagByAttribute(source: string, tagName: string, attr: string, value: string): string | undefined {
  const re = new RegExp(`<${escapeRegExp(tagName)}\\b[^>]*\\b${escapeRegExp(attr)}\\s*=\\s*["']${escapeRegExp(value)}["'][^>]*>`, "i");
  const open = re.exec(source);
  if (open === null || open.index === undefined) {
    return undefined;
  }
  return extractElementFrom(source, open.index, tagName);
}

function matchTagByClass(source: string, tagName: string, className: string): string | undefined {
  if (className === "") {
    return undefined;
  }
  const re = new RegExp(
    `<${escapeRegExp(tagName)}\\b[^>]*\\bclass\\s*=\\s*["'][^"']*\\b${escapeRegExp(className)}\\b[^"']*["'][^>]*>`,
    "i"
  );
  const open = re.exec(source);
  if (open === null || open.index === undefined) {
    return undefined;
  }
  return extractElementFrom(source, open.index, tagName);
}

function fuzzyFindByOpenTag(
  source: string,
  panel: { readonly tagName: string; readonly className: string; readonly id: string }
): string | undefined {
  if (panel.id) {
    return matchTagByAttribute(source, panel.tagName, "id", panel.id);
  }
  const firstClass = panel.className.split(/\s+/).filter(Boolean)[0];
  if (firstClass) {
    return matchTagByClass(source, panel.tagName, firstClass);
  }
  return undefined;
}

function extractElementFrom(source: string, start: number, tagName: string): string | undefined {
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function replaceOnce(source: string, from: string, to: string): string | undefined {
  const index = source.indexOf(from);
  if (index < 0) {
    return undefined;
  }
  return source.slice(0, index) + to + source.slice(index + from.length);
}

export function panelLabel(panel: {
  readonly textPreview: string;
  readonly className: string;
  readonly id: string;
  readonly tagName: string;
  readonly selector: string;
}): string {
  if (panel.textPreview.trim() !== "") {
    return panel.textPreview.slice(0, 24);
  }
  if (panel.id) {
    return `#${panel.id}`;
  }
  const cls = panel.className.split(/\s+/).filter(Boolean)[0];
  if (cls) {
    return `${panel.tagName}.${cls}`;
  }
  return panel.selector || panel.tagName;
}
