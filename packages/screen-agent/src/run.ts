import type { ProtocolDiagnostic, ScreenConfig } from "@screen-platform/protocol";
import { loadScreenConfig, type LoadScreenResult } from "@screen-platform/runtime-core";
import { listWidgetCatalog } from "./catalog";
import type { ChartEditChat, ChatMessage } from "./deepseek-chart-edit";
import { SCREEN_AGENT_INSTRUCTIONS } from "./instructions";
import { normalizeGeneratedScreen } from "./normalize-generated-screen";
import { createSampleOperationsScreen } from "./sample";

export interface ScreenAgentRun {
  readonly source: "sample" | "deepseek";
  readonly brief: string;
  readonly note: string;
  readonly config: ScreenConfig;
  readonly modelReply?: string;
}

export interface RunScreenAgentOptions {
  readonly chat?: ChartEditChat;
}

const SCREEN_SKELETON = `{
  "schemaVersion": "1.0.0",
  "id": "operations-overview",
  "name": "运营总览",
  "viewport": { "width": 1920, "height": 1080, "scaleMode": "fit" },
  "theme": {
    "id": "default-dark",
    "tokens": {
      "color.background": "#07111f",
      "color.text": "#e8f4ff",
      "color.accent": "#38bdf8",
      "color.panel": "#0d1b2e"
    }
  },
  "dataSources": [],
  "widgets": [],
  "interactions": [],
  "metadata": {}
}`;

export async function runScreenAgent(
  brief: string,
  options?: RunScreenAgentOptions
): Promise<ScreenAgentRun> {
  const text = brief.trim();
  if (text === "") {
    return sampleRun(brief, "描述为空，已回退到固定样例。");
  }

  if (options?.chat === undefined) {
    return sampleRun(brief, "未配置 DeepSeek 对话通道，未调用模型。当前配置是固定样例。");
  }

  const first = await requestScreenJson(options.chat, buildScreenGenerateMessages(text));
  if (!first.ok) {
    return sampleRun(brief, `${first.error} 已回退到固定样例。`, first.raw);
  }

  let candidate = normalizeGeneratedScreen(first.json, text);
  let checked = loadScreenConfig(candidate);
  let raw = first.raw;

  if (!checked.ok) {
    const repair = await requestScreenJson(
      options.chat,
      buildScreenRepairMessages(text, first.raw, checked.diagnostics)
    );
    if (repair.ok) {
      raw = repair.raw;
      candidate = normalizeGeneratedScreen(repair.json, text);
      checked = loadScreenConfig(candidate);
    }
  }

  if (!checked.ok) {
    const detail = checked.diagnostics
      .slice(0, 3)
      .map((item) => `${item.code} ${item.path}`)
      .join("；");
    return sampleRun(
      brief,
      `模型配置未通过校验（${detail || "SCHEMA_INVALID"}），已回退到固定样例。`,
      raw
    );
  }

  return {
    source: "deepseek",
    brief,
    note: `已根据描述调用 DeepSeek 生成配置「${checked.config.name}」。`,
    config: checked.config,
    modelReply: raw
  };
}

export function validateScreenConfigTool(input: unknown): LoadScreenResult {
  return loadScreenConfig(input);
}

function sampleRun(brief: string, note: string, modelReply?: string): ScreenAgentRun {
  if (modelReply === undefined) {
    return {
      source: "sample",
      brief,
      note,
      config: createSampleOperationsScreen()
    };
  }
  return {
    source: "sample",
    brief,
    note,
    config: createSampleOperationsScreen(),
    modelReply
  };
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

function buildScreenGenerateMessages(brief: string): readonly ChatMessage[] {
  const catalog = listWidgetCatalog()
    .map((entry) => `- ${entry.type}: ${entry.description}`)
    .join("\n");

  return [
    {
      role: "system",
      content: [
        SCREEN_AGENT_INSTRUCTIONS,
        "只输出一个 ScreenConfig JSON 对象，不要 Markdown，不要解释。",
        "顶层必须包含：schemaVersion、id、name、viewport、theme、dataSources、widgets、interactions。",
        "id、name、theme.id 必须是非空字符串；theme 必须是对象，不能是字符串。",
        "interactions 必须是空数组 []。",
        "不要输出残缺的 metadata.design；若没有设计图，省略 design，或同时给出 assetId、width、height。",
        "每个 widget.layout 示例：{\"x\":40,\"y\":24,\"width\":1840,\"height\":72,\"zIndex\":1}",
        "骨架示例（请补全 dataSources 与 widgets）：",
        SCREEN_SKELETON,
        "可用组件：",
        catalog,
        "图表可用可选 props.advancedOptions 做样式覆盖，但不要用它伪造业务数据。"
      ].join("\n")
    },
    {
      role: "user",
      content: `请根据以下描述生成可运行的 ScreenConfig：\n${brief}`
    }
  ];
}

function buildScreenRepairMessages(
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
        "你正在修正一份未通过校验的 ScreenConfig。",
        "只输出修正后的完整 ScreenConfig JSON，不要 Markdown。",
        "必须包含非空 id、name，以及对象形式的 theme（含非空 theme.id）。",
        "骨架参考：",
        SCREEN_SKELETON
      ].join("\n")
    },
    {
      role: "user",
      content: [
        `原始描述：${brief}`,
        "校验错误：",
        issues,
        "上一版 JSON：",
        previousRaw,
        "请输出修正后的完整 JSON。"
      ].join("\n\n")
    }
  ];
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
