import type { ProtocolDiagnostic, ScreenConfig } from "@screen-platform/protocol";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { listWidgetCatalog } from "./catalog";
import type { ChartEditChat, ChatMessage } from "./deepseek-chart-edit";
import { createTemplateFromDesign, type DesignTemplateResult } from "./design-template";
import { detectDesignRegions, type DesignRaster, type DesignRegion } from "./design-layout";
import { SCREEN_AGENT_INSTRUCTIONS } from "./instructions";
import { normalizeGeneratedScreen } from "./normalize-generated-screen";

export interface DesignAiTemplateResult extends DesignTemplateResult {
  readonly source: "deepseek" | "heuristic";
  readonly note: string;
  readonly modelReply?: string;
}

export interface CreateDesignTemplateWithAiOptions {
  readonly chat?: ChartEditChat;
  readonly fileName?: string;
}

/**
 * 设计图 → 内部 ScreenConfig 自建模版。
 * 遵循 skills/frontend-dashboard-skills：先版面分析，再组件/页面/图表约束生成；失败回退启发式。
 */
export async function createDesignTemplateWithAi(
  raster: DesignRaster,
  assetId: string,
  options?: CreateDesignTemplateWithAiOptions
): Promise<DesignAiTemplateResult> {
  const heuristic = createTemplateFromDesign(raster, assetId);
  const regions = detectDesignRegions(raster);
  const palette = sampleDesignPalette(raster);
  const fileName = options?.fileName?.trim() || assetId;
  const analysisSpec = buildScreenshotAnalysisSpec({
    assetId,
    fileName,
    width: raster.width,
    height: raster.height,
    regions,
    palette,
    scaffold: heuristic.config
  });

  if (options?.chat === undefined) {
    return {
      ...heuristic,
      source: "heuristic",
      note: `未配置 DeepSeek，已用版面检测生成可运行自建模版「${heuristic.config.name}」（未跑完整 skills 流水线）。`
    };
  }

  const brief = buildDesignBrief({
    assetId,
    fileName,
    width: raster.width,
    height: raster.height,
    regions,
    palette,
    scaffold: heuristic.config,
    analysisSpec
  });

  const first = await requestScreenJson(options.chat, buildDesignGenerateMessages(brief));
  if (!first.ok) {
    return {
      ...heuristic,
      source: "heuristic",
      note: `${first.error} 已回退为版面检测模板「${heuristic.config.name}」。`,
      ...(first.raw === undefined ? {} : { modelReply: first.raw })
    };
  }

  let candidate = attachDesignMetadata(
    normalizeGeneratedScreen(first.json, `设计图导入：${fileName}`),
    assetId,
    raster.width,
    raster.height
  );
  let checked = loadScreenConfig(candidate);
  let raw = first.raw;

  if (!checked.ok) {
    const repair = await requestScreenJson(
      options.chat,
      buildDesignRepairMessages(brief, first.raw, checked.diagnostics)
    );
    if (repair.ok) {
      raw = repair.raw;
      candidate = attachDesignMetadata(
        normalizeGeneratedScreen(repair.json, `设计图导入：${fileName}`),
        assetId,
        raster.width,
        raster.height
      );
      checked = loadScreenConfig(candidate);
    }
  }

  if (!checked.ok) {
    const detail = checked.diagnostics
      .slice(0, 3)
      .map((item) => `${item.code} ${item.path}`)
      .join("；");
    return {
      ...heuristic,
      source: "heuristic",
      note: `AI 配置未通过校验（${detail || "SCHEMA_INVALID"}），已回退为版面检测模板。`,
      modelReply: raw
    };
  }

  return {
    config: checked.config,
    detected: heuristic.detected,
    regionCount: heuristic.regionCount,
    source: "deepseek",
    note: `已按 frontend-dashboard-skills 工作流，根据设计图「${fileName}」生成自建模版「${checked.config.name}」（${String(checked.config.widgets.length)} 个模块）。`,
    modelReply: raw
  };
}

/** 与 skills/frontend-dashboard-skills 对齐的导入约束，注入模型 system/user。 */
export const DESIGN_IMAGE_IMPORT_SKILL_BRIEF = [
  "本任务遵循 skills/frontend-dashboard-skills 导入流水线：",
  "1) screenshot-analysis：先吃透区块几何/配色/组件清单，再生成配置；不确定处标 inferred。",
  "2) component-development：按区域映射为可复用 Widget，props/数据边界清晰。",
  "3) page-reconstruction：输出可运行 ScreenConfig；禁止把整张设计图当页面背景；标题/图标用 widget 实现。",
  "4) chart-generation：图表用 chart.bar/line/pie/map；static 数据显式 mock，勿假装实时。",
  "5) visual-acceptance：布局与原图比例对齐；切图只用空框/装饰底，避免内容重影。",
  "切图规则：背景与面板框不得含标题、数字、图例、图标；这些由 builtin.text / metric.kpi / chart.* 渲染。"
].join("\n");

function buildScreenshotAnalysisSpec(input: {
  readonly assetId: string;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly regions: readonly DesignRegion[];
  readonly palette: DesignPalette;
  readonly scaffold: ScreenConfig;
}): string {
  const viewport = input.scaffold.viewport;
  const regionRows = input.regions.slice(0, 16).map((region, index) => {
    const xPct = ((region.x / input.width) * 100).toFixed(1);
    const yPct = ((region.y / input.height) * 100).toFixed(1);
    const wPct = ((region.width / input.width) * 100).toFixed(1);
    const hPct = ((region.height / input.height) * 100).toFixed(1);
    const x = Math.round((region.x / input.width) * viewport.width);
    const y = Math.round((region.y / input.height) * viewport.height);
    const w = Math.max(1, Math.round((region.width / input.width) * viewport.width));
    const h = Math.max(1, Math.round((region.height / input.height) * viewport.height));
    return `| R${String(index + 1)} | ${xPct}% / ${yPct}% | ${wPct}% × ${hPct}% | x=${String(x)} y=${String(y)} w=${String(w)} h=${String(h)} | inferred panel/chart/kpi |`;
  });

  return [
    "## screenshot-analysis（自动草稿）",
    `- Canvas: ${String(input.width)}×${String(input.height)} → viewport ${String(viewport.width)}×${String(viewport.height)} scaleMode=fit`,
    `- Tokens: bg ${input.palette.background}, text ${input.palette.text}, accent ${input.palette.accent}, panel ${input.palette.panel}`,
    `- Asset: ${input.assetId} / ${input.fileName}`,
    "| Region | xy% | size% | layout px | role (inferred) |",
    "| --- | --- | --- | --- | --- |",
    ...(regionRows.length > 0
      ? regionRows
      : ["| R0 | — | — | — | inferred four-quadrant dashboard |"]),
    "Acceptance: 布局比例贴近原图；标题/KPI/图例不依赖带字切图；图表类型与区块匹配。"
  ].join("\n");
}

function buildDesignBrief(input: {
  readonly assetId: string;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly regions: readonly DesignRegion[];
  readonly palette: DesignPalette;
  readonly scaffold: ScreenConfig;
  readonly analysisSpec: string;
}): string {
  const viewport = input.scaffold.viewport;
  const regionLines = input.regions.slice(0, 12).map((region, index) => {
    const x = Math.round((region.x / input.width) * viewport.width);
    const y = Math.round((region.y / input.height) * viewport.height);
    const w = Math.max(1, Math.round((region.width / input.width) * viewport.width));
    const h = Math.max(1, Math.round((region.height / input.height) * viewport.height));
    return `${index + 1}. 约 x=${String(x)}, y=${String(y)}, w=${String(w)}, h=${String(h)}（segments=${String(region.segments)}）`;
  });

  return [
    DESIGN_IMAGE_IMPORT_SKILL_BRIEF,
    "",
    input.analysisSpec,
    "",
    `设计图文件：${input.fileName}`,
    `资源 id：${input.assetId}`,
    `原图像素：${String(input.width)}×${String(input.height)}`,
    `目标视口：${String(viewport.width)}×${String(viewport.height)}，scaleMode=fit`,
    `配色建议：背景 ${input.palette.background}，文字 ${input.palette.text}，强调色 ${input.palette.accent}，面板 ${input.palette.panel}`,
    "版面区块（按面积/连通域粗检，请映射为 title / kpi / chart / table 等）：",
    regionLines.length > 0 ? regionLines.join("\n") : "（区块不足，请采用常见大屏四区布局）",
    "启发式骨架（可调整文案、数据与组件类型，但布局比例尽量贴近设计图）：",
    JSON.stringify(
      {
        id: input.scaffold.id,
        name: input.scaffold.name,
        viewport: input.scaffold.viewport,
        theme: input.scaffold.theme,
        widgets: input.scaffold.widgets.map((widget) => ({
          id: widget.id,
          type: widget.type,
          layout: widget.layout
        }))
      },
      null,
      2
    ),
    "要求：生成完整可运行 ScreenConfig；中文业务文案；static 数据源含合理示例数据；theme.tokens 贴近配色；metadata.design 含 assetId/width/height。"
  ].join("\n");
}

function buildDesignGenerateMessages(brief: string): readonly ChatMessage[] {
  const catalog = listWidgetCatalog()
    .map((entry) => `- ${entry.type}: ${entry.description}`)
    .join("\n");

  return [
    {
      role: "system",
      content: [
        SCREEN_AGENT_INSTRUCTIONS,
        DESIGN_IMAGE_IMPORT_SKILL_BRIEF,
        "本次任务：按 screenshot-analysis → component-development → page-reconstruction → chart-generation 约束，生成「内部自建模版」ScreenConfig，不是复刻 HTML DOM。",
        "只输出一个 ScreenConfig JSON 对象，不要 Markdown，不要解释。",
        "必须可被平台运行时直接渲染；widgets 使用目录内类型。",
        "每个 widget.layout 必须含数值 x/y/width/height/zIndex，例如 {\"x\":40,\"y\":24,\"width\":1840,\"height\":72,\"zIndex\":1}。",
        "可用组件：",
        catalog
      ].join("\n")
    },
    {
      role: "user",
      content: `请根据以下设计图分析结果（含 skills 流水线约束）生成可用 ScreenConfig：\n${brief}`
    }
  ];
}

function buildDesignRepairMessages(
  brief: string,
  previousRaw: string,
  diagnostics: readonly ProtocolDiagnostic[]
): readonly ChatMessage[] {
  const issues = diagnostics
    .slice(0, 8)
    .map((item) => `- ${item.code} ${item.path}: ${item.message}`)
    .join("\n");

  return [
    {
      role: "system",
      content: [
        SCREEN_AGENT_INSTRUCTIONS,
        DESIGN_IMAGE_IMPORT_SKILL_BRIEF,
        "你正在修正设计图导入生成的 ScreenConfig。",
        "只输出修正后的完整 ScreenConfig JSON，不要 Markdown。",
        "必须保留可运行结构，并包含完整 metadata.design（assetId、width、height）。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        "设计图分析：",
        brief,
        "校验错误：",
        issues,
        "上一版 JSON：",
        previousRaw,
        "请输出修正后的完整 JSON。"
      ].join("\n\n")
    }
  ];
}

function attachDesignMetadata(
  input: unknown,
  assetId: string,
  width: number,
  height: number
): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }
  const record = { ...(input as Record<string, unknown>) };
  const metaRaw = record.metadata;
  const meta =
    typeof metaRaw === "object" && metaRaw !== null && !Array.isArray(metaRaw)
      ? { ...(metaRaw as Record<string, unknown>) }
      : {};
  meta.design = {
    assetId: assetId.trim() || "design-import",
    width,
    height
  };
  if (typeof meta.createdBy !== "string" || meta.createdBy.trim() === "") {
    meta.createdBy = "screen-agent";
  }
  if (typeof meta.description !== "string" || meta.description.trim() === "") {
    meta.description = "由设计图 AI 生成的内部自建模版";
  }
  record.metadata = meta;
  return record;
}

interface DesignPalette {
  readonly background: string;
  readonly text: string;
  readonly accent: string;
  readonly panel: string;
}

function sampleDesignPalette(raster: DesignRaster): DesignPalette {
  const bg = averageColor(raster, [
    [0, 0],
    [raster.width - 1, 0],
    [0, raster.height - 1],
    [raster.width - 1, raster.height - 1]
  ]);
  const mid = averageColor(raster, [
    [Math.floor(raster.width / 2), Math.floor(raster.height / 2)],
    [Math.floor(raster.width * 0.25), Math.floor(raster.height * 0.25)],
    [Math.floor(raster.width * 0.75), Math.floor(raster.height * 0.4)]
  ]);
  const luminance = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
  const text = luminance < 140 ? "#e8f4ff" : "#0f172a";
  const panel = mixToward(bg, mid, 0.35);
  return {
    background: toHex(bg),
    text,
    accent: toHex(boostAccent(mid)),
    panel: toHex(panel)
  };
}

function averageColor(
  raster: DesignRaster,
  points: ReadonlyArray<readonly [number, number]>
): { r: number; g: number; b: number } {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [x, y] of points) {
    const px = Math.min(raster.width - 1, Math.max(0, x));
    const py = Math.min(raster.height - 1, Math.max(0, y));
    const index = (py * raster.width + px) * 4;
    r += raster.rgba[index] ?? 0;
    g += raster.rgba[index + 1] ?? 0;
    b += raster.rgba[index + 2] ?? 0;
  }
  const n = Math.max(1, points.length);
  return { r: r / n, g: g / n, b: b / n };
}

function mixToward(
  from: { r: number; g: number; b: number },
  to: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: from.r + (to.r - from.r) * t,
    g: from.g + (to.g - from.g) * t,
    b: from.b + (to.b - from.b) * t
  };
}

function boostAccent(color: { r: number; g: number; b: number }): { r: number; g: number; b: number } {
  return {
    r: Math.min(255, color.r * 0.55 + 56),
    g: Math.min(255, color.g * 0.55 + 189),
    b: Math.min(255, color.b * 0.55 + 248)
  };
}

function toHex(color: { r: number; g: number; b: number }): string {
  const channel = (value: number): string =>
    Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0");
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

async function requestScreenJson(
  chat: ChartEditChat,
  messages: readonly ChatMessage[]
): Promise<{ ok: true; json: unknown; raw: string } | { ok: false; error: string; raw?: string }> {
  let raw: string;
  try {
    raw = await chat(messages);
  } catch (error) {
    const message = error instanceof Error ? error.message : "DeepSeek 调用失败";
    return { ok: false, error: message };
  }

  const parsed = extractJsonObject(raw);
  if (parsed === undefined) {
    return { ok: false, error: "模型没有返回可解析的 ScreenConfig JSON", raw };
  }

  try {
    return { ok: true, json: JSON.parse(parsed) as unknown, raw };
  } catch {
    return { ok: false, error: "模型返回的 JSON 无法解析", raw };
  }
}

function extractJsonObject(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1] !== undefined) {
    const inner = fenced[1].trim();
    if (inner.startsWith("{") && inner.endsWith("}")) {
      return inner;
    }
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return undefined;
}
