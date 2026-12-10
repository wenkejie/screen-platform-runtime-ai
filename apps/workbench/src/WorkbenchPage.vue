<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRaw, watch } from "vue";
import type { ProtocolDiagnostic, ScreenConfig } from "@screen-platform/protocol";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { ScreenView } from "@screen-platform/runtime-vue";
import {
  applyWidgetInstruction,
  createDesignTemplateWithAi,
  createSampleOperationsScreen,
  runScreenAgent,
  SAMPLE_BRIEF,
  suggestEditRoleForWidget,
  WIDGET_EDIT_ROLE_LIST,
  type WidgetEditRoleId
} from "@screen-platform/screen-agent";
import EditChatDialog, {
  type EditChatAttachment,
  type EditChatMessage,
  type EditRoleSelection
} from "./EditChatDialog.vue";
import GenerateResultDialog from "./GenerateResultDialog.vue";
import HistoryDialog from "./HistoryDialog.vue";
import RegionCaptureOverlay from "./RegionCaptureOverlay.vue";
import SnapshotDialog from "./SnapshotDialog.vue";
import TemplateLibraryDialog from "./TemplateLibraryDialog.vue";
import { chatViaDeepSeekProxy } from "./deepseek-client";
import {
  buildRegionInstructionContext,
  captureHtmlFrameRegion,
  captureScreenCanvasRegion,
  hitTestWidgets,
  resolveCanvasPlacement,
  stageRectToCanvasRect,
  type CanvasRect,
  type RegionCaptureResult
} from "./region-capture";
import {
  clearHistory,
  listHistoryEntries,
  pushHistoryEntry,
  readHistoryEntry,
  readPreviousHistoryEntry,
  type HistorySource,
  type ScreenHistoryEntry
} from "./history-store";
import {
  deleteLibraryItem,
  discoverTemplateModules,
  listHtmlTemplateFiles,
  listLibraryItems,
  patchLibraryItemMeta,
  readHtmlTemplateFile,
  readLibraryItem,
  readTemplateModules,
  writeHtmlTemplateFile,
  writeLibraryItem,
  writeTemplateModules,
  type HtmlSourceFileInfo,
  type LibraryItem
} from "./mock-library-client";
import {
  confirmAllModules,
  parseTemplateModulesDocument,
  upsertModule,
  type TemplateModulesDocument
} from "./html-modules";
import {
  buildCssDigest,
  detectTechStack,
  locatePanelSnippet,
  panelLabel,
  replaceOnce,
  type HtmlPanelSelection,
  type HtmlStyleContext
} from "./html-panel-edit";
import {
  clearHtmlPreview,
  readHtmlPreview,
  readPreviewConfig,
  saveHtmlPreview,
  savePreviewConfig,
  writePreviewTransfer,
  type HtmlPreviewState
} from "./preview-store";
import { formatHtmlEditFeedback, formatWidgetEditFeedback } from "./widget-change";
import {
  fetchApiHealth,
  type ApiHealthState
} from "./api-health";

const brief = ref(SAMPLE_BRIEF);
const apiHealth = ref<ApiHealthState>({ kind: "loading" });
let apiHealthTimer: number | undefined;
let apiHealthAbort: AbortController | undefined;
const note = ref("");
const configText = ref("");
const diagnostics = ref<ProtocolDiagnostic[]>([]);
const validConfig = ref<ScreenConfig | null>(null);
const designInput = ref<HTMLInputElement | null>(null);
const editMode = ref(false);
const exitingEdit = ref(false);
const chatOpen = ref(false);
const historyOpen = ref(false);
const snapshotOpen = ref(false);
const templateOpen = ref(false);
const templatePreferCreate = ref(false);
const selectedWidgetId = ref("");
const widgetInstruction = ref("改成折线图");
/** 对话修改角色：auto=按指令识别；其余为手动指定 */
const editRoleSelection = ref<EditRoleSelection>("auto");
const editRoleOptions = WIDGET_EDIT_ROLE_LIST;
const applyingEdit = ref(false);
const generating = ref(false);
const importingDesign = ref(false);
const libraryBusy = ref(false);
const generateDialogOpen = ref(false);
const generateDialogTitle = ref("生成结果");
const generateDialogNote = ref("");
const generateDialogReply = ref("");
const generateDialogApplied = ref(false);
const previewRevision = ref(0);
const htmlPreview = ref<HtmlPreviewState | null>(null);
const htmlPreviewRevision = ref(0);
const htmlFiles = ref<HtmlSourceFileInfo[]>([]);
const htmlEntry = ref("index.html");
const htmlActivePath = ref("");
const htmlSourceText = ref("");
const htmlSourceDirty = ref(false);
const htmlSourceLoading = ref(false);
const htmlSourceSaving = ref(false);
const htmlUndoStack = ref<string[]>([]);
const htmlSelectedPanel = ref<HtmlPanelSelection | null>(null);
const htmlStyleContext = ref<HtmlStyleContext | null>(null);
const htmlStyleLoading = ref(false);
const htmlModules = ref<TemplateModulesDocument | null>(null);
const htmlModulesLoading = ref(false);
const chatMessages = ref<EditChatMessage[]>([]);
const undoStack = ref<string[]>([]);
const historyEntries = ref<ScreenHistoryEntry[]>([...listHistoryEntries()]);
const snapshotItems = ref<LibraryItem[]>([]);
const templateItems = ref<LibraryItem[]>([]);
const previewStage = ref<HTMLElement | null>(null);
const regionCaptureActive = ref(false);
const regionCapturing = ref(false);
const pendingRegionCapture = ref<RegionCaptureResult | null>(null);
let messageSeq = 0;
let skipNextHistory = false;

const currentScreenName = computed(
  () => htmlPreview.value?.name ?? validConfig.value?.name ?? "未命名大屏"
);
const currentScreenId = computed(() => htmlPreview.value?.id ?? validConfig.value?.id ?? "");
const isHtmlPreview = computed(() => htmlPreview.value !== null);
const selectedPanelLabel = computed(() => {
  if (htmlSelectedPanel.value === null) {
    return "未点选板块";
  }
  return panelLabel(htmlSelectedPanel.value);
});
const selectedLabel = computed(() => {
  if (isHtmlPreview.value) {
    if (htmlSelectedPanel.value !== null) {
      return selectedPanelLabel.value;
    }
    return htmlActivePath.value === "" ? "未点选板块" : `源码 ${htmlActivePath.value}`;
  }
  const widget = validConfig.value?.widgets.find((item) => item.id === selectedWidgetId.value);
  if (widget === undefined) {
    return "未选择";
  }
  return widget.name ?? widget.id;
});

const chatSelectedReady = computed(() =>
  isHtmlPreview.value ? htmlSelectedPanel.value !== null : selectedWidgetId.value !== ""
);
const canUndo = computed(() =>
  isHtmlPreview.value ? htmlUndoStack.value.length > 0 : undoStack.value.length > 0
);
const editChatTitle = computed(() => (isHtmlPreview.value ? "板块编辑" : "模块编辑"));
const editChatEmptyHint = computed(() =>
  isHtmlPreview.value
    ? "在右侧预览点选某一板块后，再用对话修改该板块；首次编辑会读取源码与样式，尽量保持原风格与技术栈。"
    : "在预览中点选模块后，右侧输入指令。用户消息在右，DeepSeek/系统回复在左，并显示改动监视。"
);
const editChatPlaceholder = computed(() =>
  isHtmlPreview.value
    ? "例如：只改这个板块标题为「水质监测」，保留原配色和布局"
    : "例如：改成折线图，并突出本月数据"
);
const chatAttachment = computed<EditChatAttachment | null>(() => {
  const pending = pendingRegionCapture.value;
  if (pending === null) {
    return null;
  }
  const primary = pending.primaryWidgetId ?? "未命中模块";
  const rect = pending.canvasRect;
  return {
    imageDataUrl: pending.imageDataUrl,
    label: `${primary} · ${String(rect.width)}×${String(rect.height)} @(${String(rect.x)},${String(rect.y)})`
  };
});
const htmlModulesSummary = computed(() => {
  const doc = htmlModules.value;
  if (doc === null) {
    return "尚未加载模块清单";
  }
  const confirmed = doc.modules.filter((item) => item.status === "confirmed").length;
  return `${String(doc.modules.length)} 个模块（已确认 ${String(confirmed)}）· ${doc.status}`;
});
const htmlFrameSrc = computed(() => {
  const current = htmlPreview.value;
  if (current === null) {
    return "";
  }
  const [pathPart, query = ""] = current.previewUrl.split("?");
  const params = new URLSearchParams(query);
  if (editMode.value) {
    params.set("edit", "1");
  } else {
    params.delete("edit");
  }
  const q = params.toString();
  return q === "" ? (pathPart ?? "") : `${pathPart ?? ""}?${q}`;
});
const previewTitle = computed(
  () => htmlPreview.value?.name ?? validConfig.value?.name ?? "预览已停止"
);
const canRestorePrevious = computed(() => {
  if (validConfig.value === null) {
    return historyEntries.value.length > 0;
  }
  return readPreviousHistoryEntry(validConfig.value) !== undefined;
});

function nextMessageId(prefix: string): string {
  messageSeq += 1;
  return `${prefix}-${String(messageSeq)}`;
}

function sourceLabel(source: string): string {
  if (source === "ai") {
    return "DeepSeek";
  }
  if (source === "json") {
    return "ECharts JSON";
  }
  if (source === "style") {
    return "本地改类型";
  }
  return "系统";
}

function htmlEditRoleHint(selection: EditRoleSelection): string {
  if (selection === "auto") {
    return "当前角色：自动识别，按用户指令判断侧重点。";
  }
  const role = editRoleOptions.find((item) => item.id === selection);
  if (role === undefined) {
    return "";
  }
  const focus: Record<WidgetEditRoleId, string> = {
    style: "优先改 CSS class、布局、对齐、字号、颜色与间距，少动业务文案与图表数据绑定。",
    "chart-visual": "优先改图表展示（ECharts option、图例、配色、标签、网格），保留数据字段。",
    "chart-type": "优先调整图表类型/渲染方式，保持数据源与容器结构。",
    content: "优先改标题与可见文案，尽量不动布局与图表配置。",
    kpi: "优先改指标数字区展示形态与尺寸，避免无关结构改动。",
    table: "优先改表格区域布局与表头展示，不要伪造行数据。",
    general: "做最小必要改动，保持结构与技术栈。"
  };
  return `当前角色：${role.label}。${focus[role.id]}`;
}

function refreshHistory(): void {
  historyEntries.value = [...listHistoryEntries()];
}

function rememberConfig(config: ScreenConfig, source: HistorySource): void {
  if (skipNextHistory) {
    skipNextHistory = false;
    return;
  }
  pushHistoryEntry({
    label: config.name,
    source,
    config
  });
  refreshHistory();
}

async function publish(
  config: ScreenConfig,
  options?: {
    readonly remountPreview?: boolean;
    readonly historySource?: HistorySource;
  }
): Promise<void> {
  configText.value = JSON.stringify(config, null, 2);
  await applyParsed(config, options);
}

async function applyParsed(
  input: unknown,
  options?: {
    readonly remountPreview?: boolean;
    readonly historySource?: HistorySource;
  }
): Promise<void> {
  const result = loadScreenConfig(input);
  if (result.ok) {
    diagnostics.value = [];
    if (options?.remountPreview !== false) {
      selectedWidgetId.value = "";
    }
    htmlPreview.value = null;
    clearHtmlPreview();
    // 先卸再挂，避免 Vue 批量更新时复用旧 ScreenView / ECharts 实例
    validConfig.value = null;
    await nextTick();
    previewRevision.value += 1;
    validConfig.value = result.config;
    savePreviewConfig(result.config);
    if (options?.historySource !== undefined) {
      rememberConfig(result.config, options.historySource);
    } else if (skipNextHistory) {
      skipNextHistory = false;
    }
    return;
  }

  validConfig.value = null;
  diagnostics.value = [...result.diagnostics];
}

function applyHtmlTemplate(state: HtmlPreviewState): void {
  validConfig.value = null;
  diagnostics.value = [];
  selectedWidgetId.value = "";
  undoStack.value = [];
  chatMessages.value = [];
  htmlUndoStack.value = [];
  htmlSelectedPanel.value = null;
  htmlStyleContext.value = null;
  htmlModules.value = null;
  htmlSourceDirty.value = false;
  htmlSourceText.value = "";
  htmlActivePath.value = "";
  htmlFiles.value = [];
  htmlPreviewRevision.value += 1;
  htmlPreview.value = state;
  saveHtmlPreview(state);
  note.value = `已临时预览外部素材「${state.name}」。完整导入为自建模版后续实现；当前可按模块清单做素材级修改。`;
  void loadHtmlEditorContext(state.id);
  void loadHtmlModules(state.id);
}

async function loadHtmlModules(id: string): Promise<void> {
  htmlModulesLoading.value = true;
  try {
    const raw = await readTemplateModules(id);
    const parsed = parseTemplateModulesDocument(raw);
    if (!parsed.ok) {
      note.value = parsed.error;
      htmlModules.value = null;
      return;
    }
    htmlModules.value = parsed.value;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "加载模块清单失败";
  } finally {
    htmlModulesLoading.value = false;
  }
}

async function rediscoverHtmlModules(): Promise<void> {
  const current = htmlPreview.value;
  if (current === null || htmlModulesLoading.value) {
    return;
  }
  htmlModulesLoading.value = true;
  try {
    const raw = await discoverTemplateModules(current.id);
    const parsed = parseTemplateModulesDocument(raw);
    if (!parsed.ok) {
      note.value = parsed.error;
      return;
    }
    htmlModules.value = parsed.value;
    reloadHtmlPreview();
    note.value = `已重新扫描模块：${String(parsed.value.modules.length)} 个草稿，请点选确认。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "扫描模块失败";
  } finally {
    htmlModulesLoading.value = false;
  }
}

async function confirmAllHtmlModules(): Promise<void> {
  const current = htmlPreview.value;
  const doc = htmlModules.value;
  if (current === null || doc === null) {
    return;
  }
  const next = confirmAllModules(doc);
  htmlModulesLoading.value = true;
  try {
    const saved = await writeTemplateModules(current.id, next);
    const parsed = parseTemplateModulesDocument(saved);
    htmlModules.value = parsed.ok ? parsed.value : next;
    note.value = `已确认全部 ${String(next.modules.length)} 个模块。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "确认模块失败";
  } finally {
    htmlModulesLoading.value = false;
  }
}

async function confirmSelectedAsModule(): Promise<void> {
  const current = htmlPreview.value;
  const panel = htmlSelectedPanel.value;
  const doc = htmlModules.value;
  if (current === null || panel === null) {
    note.value = "请先点选预览中的模块。";
    return;
  }
  const base =
    doc ??
    ({
      schemaVersion: "1.0.0" as const,
      templateId: current.id,
      status: "draft" as const,
      generatedAt: new Date().toISOString(),
      modules: []
    } satisfies TemplateModulesDocument);
  const existing = base.modules.find(
    (item) => item.selector === panel.selector || item.label === panel.textPreview
  );
  const module = {
    id: existing?.id ?? `m-${Date.now().toString(36)}`,
    label: panel.textPreview || panel.selector || panel.tagName,
    selector: panel.selector || `${panel.tagName}${panel.className ? `.${panel.className.split(/\s+/)[0]}` : ""}`,
    role: "panel" as const,
    status: "confirmed" as const,
    ...(existing?.fingerprint === undefined ? {} : { fingerprint: existing.fingerprint })
  };
  const next = upsertModule(base, module);
  htmlModulesLoading.value = true;
  try {
    const saved = await writeTemplateModules(current.id, next);
    const parsed = parseTemplateModulesDocument(saved);
    htmlModules.value = parsed.ok ? parsed.value : next;
    reloadHtmlPreview();
    note.value = `已将「${module.label}」确认为模块并写入清单。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "写入模块清单失败";
  } finally {
    htmlModulesLoading.value = false;
  }
}

async function loadHtmlEditorContext(id: string): Promise<void> {
  htmlSourceLoading.value = true;
  try {
    const listed = await listHtmlTemplateFiles(id);
    htmlEntry.value = listed.entry;
    htmlFiles.value = [...listed.files];
    const preferred =
      listed.files.find((file) => file.path === listed.entry)?.path ??
      listed.files.find((file) => file.path.endsWith(".html"))?.path ??
      listed.files[0]?.path;
    if (preferred !== undefined) {
      await openHtmlSourceFile(id, preferred);
    }
  } catch (error) {
    note.value = error instanceof Error ? error.message : "加载 HTML 源码失败";
  } finally {
    htmlSourceLoading.value = false;
  }
}

async function openHtmlSourceFile(id: string, filePath: string): Promise<void> {
  if (htmlSourceDirty.value && htmlActivePath.value !== "" && htmlActivePath.value !== filePath) {
    if (!window.confirm(`文件「${htmlActivePath.value}」有未保存修改，切换将丢弃，是否继续？`)) {
      return;
    }
  }
  htmlSourceLoading.value = true;
  try {
    const file = await readHtmlTemplateFile(id, filePath);
    htmlActivePath.value = file.path;
    htmlSourceText.value = file.content;
    htmlSourceDirty.value = false;
    htmlUndoStack.value = [];
  } catch (error) {
    note.value = error instanceof Error ? error.message : "读取源码失败";
  } finally {
    htmlSourceLoading.value = false;
  }
}

function onHtmlSourceInput(value: string): void {
  htmlSourceText.value = value;
  htmlSourceDirty.value = true;
}

function reloadHtmlPreview(): void {
  const current = htmlPreview.value;
  if (current === null) {
    return;
  }
  const base = current.previewUrl.split("?")[0] ?? current.previewUrl;
  htmlPreviewRevision.value += 1;
  htmlPreview.value = {
    ...current,
    previewUrl: `${base}?t=${String(Date.now())}`
  };
  saveHtmlPreview(htmlPreview.value);
}

async function saveHtmlSource(): Promise<void> {
  const current = htmlPreview.value;
  if (current === null || htmlActivePath.value === "") {
    note.value = "没有可保存的 HTML 源码文件。";
    return;
  }
  htmlSourceSaving.value = true;
  try {
    await writeHtmlTemplateFile(current.id, htmlActivePath.value, htmlSourceText.value);
    htmlSourceDirty.value = false;
    reloadHtmlPreview();
    note.value = `已保存「${htmlActivePath.value}」，预览已刷新。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "保存源码失败";
  } finally {
    htmlSourceSaving.value = false;
  }
}

function extractHtmlEditContent(raw: string): string | undefined {
  const fenced = raw.match(/```(?:html|css|javascript|js|json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1] !== undefined && fenced[1].trim() !== "") {
    return fenced[1].trim();
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("<!") || trimmed.startsWith("<") || trimmed.includes("{") || trimmed.includes(":")) {
    return trimmed;
  }
  return undefined;
}

async function ensureHtmlStyleContext(force = false): Promise<HtmlStyleContext | null> {
  const current = htmlPreview.value;
  if (current === null) {
    return null;
  }
  if (!force && htmlStyleContext.value !== null) {
    return htmlStyleContext.value;
  }
  htmlStyleLoading.value = true;
  try {
    if (htmlFiles.value.length === 0) {
      await loadHtmlEditorContext(current.id);
    }
    const cssFiles = htmlFiles.value.filter((file) => file.path.toLowerCase().endsWith(".css")).slice(0, 6);
    const jsFiles = htmlFiles.value.filter((file) => /\.(js|mjs)$/i.test(file.path)).slice(0, 4);
    const entryPath = htmlEntry.value || "index.html";
    const entryFile =
      htmlActivePath.value === entryPath && htmlSourceText.value !== ""
        ? { path: entryPath, content: htmlSourceText.value }
        : await readHtmlTemplateFile(current.id, entryPath);

    if (htmlActivePath.value !== entryPath) {
      htmlActivePath.value = entryFile.path;
      htmlSourceText.value = entryFile.content;
      htmlSourceDirty.value = false;
    }

    const cssPayload: Array<{ path: string; content: string }> = [];
    for (const file of cssFiles) {
      const loaded = await readHtmlTemplateFile(current.id, file.path);
      cssPayload.push(loaded);
    }
    const stackSources = [entryFile.content, ...cssPayload.map((item) => item.content)];
    for (const file of jsFiles) {
      const loaded = await readHtmlTemplateFile(current.id, file.path);
      stackSources.push(loaded.content.slice(0, 2000));
    }
    const context: HtmlStyleContext = {
      stack: detectTechStack(stackSources),
      cssDigest: buildCssDigest(cssPayload),
      entryPath: entryFile.path,
      loadedAt: new Date().toISOString()
    };
    htmlStyleContext.value = context;
    note.value = `已读取模版源码与样式（技术栈：${context.stack.join(" / ") || "原生 HTML"}），将按原风格编辑。`;
    return context;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "读取模版风格上下文失败";
    return null;
  } finally {
    htmlStyleLoading.value = false;
  }
}

function onHtmlPanelMessage(event: MessageEvent): void {
  if (!isHtmlPreview.value || !editMode.value) {
    return;
  }
  const data = event.data as {
    type?: string;
    panel?: {
      panelId?: string;
      tagName?: string;
      id?: string;
      className?: string;
      selector?: string;
      textPreview?: string;
      outerHTML?: string;
    };
  };
  if (data?.type === "bdv-panel-ready") {
    note.value = "预览已进入板块点选模式：点击右侧某一板块后，可用「模版对话」修改。";
    return;
  }
  if (data?.type !== "bdv-panel-select" || data.panel === undefined) {
    return;
  }
  const panel = data.panel;
  const tagName = panel.tagName;
  const outerHTML = panel.outerHTML;
  if (typeof tagName !== "string" || typeof outerHTML !== "string" || outerHTML.trim() === "") {
    return;
  }
  const incoming = {
    panelId: panel.panelId ?? "",
    tagName,
    id: panel.id ?? "",
    className: panel.className ?? "",
    selector: panel.selector ?? "",
    textPreview: panel.textPreview ?? "",
    outerHTML
  };
  void (async () => {
    const current = htmlPreview.value;
    if (current === null) {
      return;
    }
    await ensureHtmlStyleContext();
    const entryPath = htmlStyleContext.value?.entryPath ?? htmlEntry.value;
    if (htmlActivePath.value !== entryPath || htmlSourceText.value === "") {
      await openHtmlSourceFile(current.id, entryPath);
    }
    const sourceSnippet = locatePanelSnippet(htmlSourceText.value, incoming);
    if (sourceSnippet === undefined) {
      note.value = "已点选板块，但未能在源码中精确定位；请换一个更完整的容器板块。";
      htmlSelectedPanel.value = null;
      return;
    }
    const selected: HtmlPanelSelection = {
      ...incoming,
      sourceSnippet
    };
    htmlSelectedPanel.value = selected;
    note.value = `已选中板块「${panelLabel(selected)}」，可打开模版对话进行修改。`;
    if (!chatOpen.value) {
      openEditChat();
    }
  })();
}

async function applyHtmlSourceEdit(): Promise<void> {
  const current = htmlPreview.value;
  const instruction = widgetInstruction.value.trim();
  const region = pendingRegionCapture.value;
  if (current === null || instruction === "" || applyingEdit.value) {
    return;
  }
  if (htmlSelectedPanel.value === null) {
    note.value = "请先在右侧预览中点选要修改的板块，或先框选区域。";
    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: "请先点选预览中的某一板块（可先用「框选问题」圈出位置），再发送编辑指令。",
        sourceLabel: "系统"
      }
    ];
    return;
  }

  chatMessages.value = [
    ...chatMessages.value,
    {
      id: nextMessageId("user"),
      role: "user",
      content: instruction,
      ...(region === null ? {} : { imageDataUrl: region.imageDataUrl })
    }
  ];
  widgetInstruction.value = "";
  pendingRegionCapture.value = null;
  applyingEdit.value = true;

  try {
    const styleContext = await ensureHtmlStyleContext();
    const entryPath = styleContext?.entryPath ?? htmlEntry.value;
    if (htmlActivePath.value !== entryPath) {
      await openHtmlSourceFile(current.id, entryPath);
    }

    const panel = htmlSelectedPanel.value;
    const beforeFile = htmlSourceText.value;
    if (!beforeFile.includes(panel.sourceSnippet)) {
      chatMessages.value = [
        ...chatMessages.value,
        {
          id: nextMessageId("assistant"),
          role: "assistant",
          content: "源码已变化，无法定位该板块，请重新点选后再试。",
          sourceLabel: "系统"
        }
      ];
      return;
    }

    const stackText = styleContext?.stack.join("、") || "原生 HTML/CSS/JS";
    const regionContext = region === null ? "" : `${buildRegionInstructionContext(region)}\n\n`;
    const roleHint = htmlEditRoleHint(editRoleSelection.value);
    const reply = await chatViaDeepSeekProxy([
      {
        role: "system",
        content:
          "你是大屏 HTML 模版板块编辑助手。选中单位是完整模块（常见结构：外层 div.box，内含 div.tit 标题与 div.boxnav 内容/图表区）。" +
          "只改这一个模块的 HTML，输出完整替换片段（必须保留最外层标签及 class，如 box / tit / boxnav）。" +
          "保持原有结构、配色与技术栈，不要拆成更小节点，不要新增 React/Vue SFC，不要引入百度地图外链，不要输出解释。" +
          "若提供了框选坐标，优先按该视觉区域理解用户意图。" +
          roleHint
      },
      {
        role: "user",
        content:
          regionContext +
          `模版：${current.name}（${current.id}）\n` +
          `技术栈：${stackText}\n` +
          `模块选择器：${panel.selector}\n` +
          `模块标题/摘要：${panel.textPreview}\n` +
          `编辑角色：${editRoleSelection.value}\n` +
          `用户指令：${instruction}\n\n` +
          `样式摘要（保持视觉风格）：\n\`\`\`css\n${styleContext?.cssDigest.slice(0, 6000) ?? ""}\n\`\`\`\n\n` +
          `待修改模块 HTML（请整段替换，保留 .box/.tit/.boxnav 结构）：\n\`\`\`html\n${panel.sourceSnippet}\n\`\`\``
      }
    ]);
    const nextPanel = extractHtmlEditContent(reply);
    if (nextPanel === undefined || nextPanel.trim() === "" || nextPanel === panel.sourceSnippet) {
      const feedback = formatHtmlEditFeedback({
        changed: false,
        note: "未得到可用的板块改写结果，请换一种说法重试。",
        sourceLabel: "DeepSeek",
        changePreview: `板块：${panel.selector}\n原片段长度：${String(panel.sourceSnippet.length)}\n模型输出未能形成有效替换。`,
        modelReply: reply,
        detail: nextPanel === panel.sourceSnippet ? "模型输出与原文相同。" : "未能从回复中提取 HTML 片段。"
      });
      chatMessages.value = [
        ...chatMessages.value,
        {
          id: nextMessageId("assistant"),
          role: "assistant",
          content: feedback.content,
          sourceLabel: "DeepSeek",
          changePreview: feedback.changePreview,
          status: feedback.status,
          ...(feedback.modelReply === undefined ? {} : { modelReply: feedback.modelReply })
        }
      ];
      return;
    }

    const nextFile = replaceOnce(beforeFile, panel.sourceSnippet, nextPanel);
    if (nextFile === undefined) {
      const feedback = formatHtmlEditFeedback({
        changed: false,
        note: "写回源码失败：未找到原板块片段。",
        sourceLabel: "系统",
        changePreview: `板块：${panel.selector}\n写回失败，源码未改动。`,
        modelReply: reply
      });
      chatMessages.value = [
        ...chatMessages.value,
        {
          id: nextMessageId("assistant"),
          role: "assistant",
          content: feedback.content,
          sourceLabel: "系统",
          changePreview: feedback.changePreview,
          status: feedback.status,
          ...(feedback.modelReply === undefined ? {} : { modelReply: feedback.modelReply })
        }
      ];
      return;
    }

    htmlUndoStack.value = [...htmlUndoStack.value, beforeFile];
    htmlSourceText.value = nextFile;
    htmlSourceDirty.value = true;
    await writeHtmlTemplateFile(current.id, entryPath, nextFile);
    htmlSourceDirty.value = false;
    htmlSelectedPanel.value = {
      ...panel,
      sourceSnippet: nextPanel,
      outerHTML: nextPanel
    };
    reloadHtmlPreview();
    const feedback = formatHtmlEditFeedback({
      changed: true,
      note: `已按原风格更新板块「${panelLabel(panel)}」，并刷新预览。`,
      sourceLabel: "DeepSeek",
      changePreview:
        `板块：${panel.selector}\n长度：${String(panel.sourceSnippet.length)} → ${String(nextPanel.length)}\n\n` +
        `改前片段：\n${panel.sourceSnippet.slice(0, 1200)}\n\n` +
        `改后片段：\n${nextPanel.slice(0, 1200)}`,
      modelReply: reply
    });
    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: feedback.content,
        sourceLabel: "DeepSeek",
        changePreview: feedback.changePreview,
        status: feedback.status,
        ...(feedback.modelReply === undefined ? {} : { modelReply: feedback.modelReply }),
        canUndo: true
      }
    ];
    note.value = `已更新板块「${panelLabel(panel)}」。`;
  } catch (error) {
    const message = error instanceof Error ? error.message : "板块对话编辑失败";
    const feedback = formatHtmlEditFeedback({
      changed: false,
      note: message,
      sourceLabel: "系统",
      ...(error instanceof Error && error.stack !== undefined ? { detail: error.stack } : {})
    });
    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: feedback.content,
        sourceLabel: "系统",
        changePreview: feedback.changePreview,
        status: feedback.status
      }
    ];
  } finally {
    applyingEdit.value = false;
  }
}

function restoreHistoryEntry(id: string): void {
  const entry = readHistoryEntry(id);
  if (entry === undefined) {
    note.value = "没有找到该历史版本。";
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(entry.configJson) as unknown;
  } catch {
    note.value = "历史版本损坏，无法还原。";
    return;
  }

  const checked = loadScreenConfig(parsed);
  if (!checked.ok) {
    note.value = "历史版本未通过校验，无法还原。";
    return;
  }

  skipNextHistory = true;
  void publish(checked.config, { remountPreview: true }).then(() => {
    pushHistoryEntry({
      label: checked.config.name,
      source: "restore",
      config: checked.config
    });
    refreshHistory();
    note.value = `已还原到「${entry.label}」（${new Date(entry.savedAt).toLocaleString("zh-CN", { hour12: false })}）。`;
    historyOpen.value = false;
  });
}

function restorePreviousVersion(): void {
  const previous = readPreviousHistoryEntry(validConfig.value);
  if (previous === undefined) {
    note.value = "没有可还原的上一版本。";
    return;
  }
  restoreHistoryEntry(previous.id);
}

function clearAllHistory(): void {
  clearHistory();
  refreshHistory();
  note.value = "已清空本地历史版本。";
}

async function refreshSnapshotItems(): Promise<void> {
  snapshotItems.value = [...(await listLibraryItems("screens"))];
}

async function refreshTemplateItems(): Promise<void> {
  templateItems.value = [...(await listLibraryItems("templates"))];
}

async function openSnapshotDialog(): Promise<void> {
  snapshotOpen.value = true;
  try {
    await refreshSnapshotItems();
  } catch (error) {
    note.value = error instanceof Error ? error.message : "加载仓库快照失败";
  }
}

async function openTemplateDialog(preferCreate = false): Promise<void> {
  templatePreferCreate.value = preferCreate;
  templateOpen.value = true;
  try {
    await refreshTemplateItems();
  } catch (error) {
    note.value = error instanceof Error ? error.message : "加载模版库失败";
  }
}

function openSnapshotFromGenerate(): void {
  generateDialogOpen.value = false;
  void openSnapshotDialog();
}

function openTemplateFromGenerate(): void {
  generateDialogOpen.value = false;
  void openTemplateDialog(true);
}

async function saveSnapshot(payload: { id: string; name: string }): Promise<void> {
  if (validConfig.value === null || libraryBusy.value) {
    note.value = "没有可保存的有效配置。";
    return;
  }
  libraryBusy.value = true;
  try {
    const saved = await writeLibraryItem("screens", {
      id: payload.id,
      name: payload.name,
      config: { ...validConfig.value, id: payload.id, name: payload.name }
    });
    await refreshSnapshotItems();
    note.value = `已保存到 mock/screens/${saved.id}.json，可用 git 提交长期留存。`;
    snapshotOpen.value = false;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "保存快照失败";
  } finally {
    libraryBusy.value = false;
  }
}

async function loadSnapshot(id: string): Promise<void> {
  if (libraryBusy.value) {
    return;
  }
  libraryBusy.value = true;
  try {
    const item = await readLibraryItem("screens", id);
    const checked = loadScreenConfig(item.config);
    if (!checked.ok) {
      note.value = "快照未通过校验，无法加载。";
      return;
    }
    undoStack.value = [];
    chatMessages.value = [];
    await publish(checked.config, { remountPreview: true, historySource: "snapshot" });
    note.value = `已从仓库快照加载「${checked.config.name}」。`;
    snapshotOpen.value = false;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "加载快照失败";
  } finally {
    libraryBusy.value = false;
  }
}

async function createTemplate(payload: {
  id: string;
  name: string;
  description: string;
  tags: string[];
}): Promise<void> {
  if (validConfig.value === null || libraryBusy.value) {
    note.value = "没有可存为模版的有效配置。";
    return;
  }
  libraryBusy.value = true;
  try {
    const saved = await writeLibraryItem("templates", {
      id: payload.id,
      name: payload.name,
      description: payload.description,
      tags: payload.tags,
      config: { ...validConfig.value, id: payload.id, name: payload.name }
    });
    await refreshTemplateItems();
    note.value = `已写入自建模版 mock/templates/${saved.id}.json。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "保存自建模版失败";
  } finally {
    libraryBusy.value = false;
  }
}

async function updateTemplate(payload: {
  id: string;
  name: string;
  description: string;
  tags: string[];
}): Promise<void> {
  if (libraryBusy.value) {
    return;
  }
  libraryBusy.value = true;
  try {
    const existing = await readLibraryItem("templates", payload.id);
    if (existing.format === "html") {
      await patchLibraryItemMeta("templates", payload.id, payload);
      await refreshTemplateItems();
      note.value = `已更新 HTML 模版元数据「${payload.id}」。`;
      return;
    }
    const saved = await writeLibraryItem("templates", {
      id: payload.id,
      name: payload.name,
      description: payload.description,
      tags: payload.tags,
      config: {
        ...(typeof existing.config === "object" && existing.config !== null
          ? (existing.config as Record<string, unknown>)
          : {}),
        id: payload.id,
        name: payload.name
      }
    });
    await refreshTemplateItems();
    note.value = `已更新模版「${saved.id}」。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "更新模版失败";
  } finally {
    libraryBusy.value = false;
  }
}

async function removeTemplate(id: string): Promise<void> {
  if (libraryBusy.value) {
    return;
  }
  if (!window.confirm(`确认删除模版「${id}」？`)) {
    return;
  }
  libraryBusy.value = true;
  try {
    await deleteLibraryItem("templates", id);
    await refreshTemplateItems();
    note.value = `已删除模版「${id}」。`;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "删除模版失败";
  } finally {
    libraryBusy.value = false;
  }
}

async function applyTemplate(id: string): Promise<void> {
  if (libraryBusy.value) {
    return;
  }
  libraryBusy.value = true;
  try {
    const item = await readLibraryItem("templates", id);
    if (item.format === "html") {
      const previewUrl = item.previewUrl ?? `/template-assets/${id}/${item.entry ?? "index.html"}`;
      applyHtmlTemplate({
        id,
        name: item.name ?? id,
        previewUrl: `${previewUrl}?t=${String(Date.now())}`
      });
      note.value = `已临时预览外部素材「${item.name ?? id}」。转为自建模版（AI 重构）功能后续实现。`;
      templateOpen.value = false;
      return;
    }
    const checked = loadScreenConfig(item.config);
    if (!checked.ok) {
      note.value = "自建模版未通过校验，无法套用。";
      return;
    }
    undoStack.value = [];
    chatMessages.value = [];
    await publish(checked.config, { remountPreview: true, historySource: "template" });
    note.value = `已套用自建模版「${checked.config.name}」，可继续编辑或保存到快照。`;
    templateOpen.value = false;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "套用模版失败";
  } finally {
    libraryBusy.value = false;
  }
}

function enterEditMode(): void {
  if (exitingEdit.value) {
    return;
  }
  editMode.value = true;
  if (isHtmlPreview.value && htmlPreview.value !== null) {
    htmlPreviewRevision.value += 1;
    if (htmlFiles.value.length === 0) {
      void loadHtmlEditorContext(htmlPreview.value.id);
    }
    if (htmlModules.value === null) {
      void loadHtmlModules(htmlPreview.value.id);
    }
    void ensureHtmlStyleContext();
  }
  if (chatMessages.value.length === 0) {
    chatMessages.value = [
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: isHtmlPreview.value
          ? "已进入模块编辑。右侧高亮为 modules.json 识别的模块容器；点选后对话修改。可「重新扫描」或「确认当前为模块」完善清单；首次编辑会读源码保持原风格。"
          : "已进入编辑模式。左侧可改描述与 JSON；点选右侧模块后可打开对话微调。退出编辑会自动校验并保存仓库快照。",
        sourceLabel: "系统"
      }
    ];
  }
}

/** 提交编辑态未落盘内容：ScreenConfig 校验 JSON；HTML 保存脏源码 */
async function commitEditSession(): Promise<boolean> {
  if (isHtmlPreview.value) {
    if (htmlSourceDirty.value) {
      await saveHtmlSource();
      if (htmlSourceDirty.value) {
        return false;
      }
    } else {
      reloadHtmlPreview();
    }
    return true;
  }

  let parsed: unknown;
  try {
    parsed = parseJson(configText.value);
  } catch {
    note.value = "退出失败：配置不是合法 JSON，请先修正后再退出。";
    return false;
  }

  const checked = loadScreenConfig(parsed);
  if (!checked.ok) {
    diagnostics.value = [...checked.diagnostics];
    note.value = "退出失败：配置未通过校验，请先修正后再退出。";
    return false;
  }

  await publish(checked.config, { remountPreview: true, historySource: "edit" });
  return true;
}

/** 退出编辑时自动写入 mock/screens 快照（以当前 id 覆盖为最新版） */
async function autoSaveSnapshotOnExit(): Promise<string | null> {
  const config = validConfig.value;
  if (config === null) {
    return null;
  }
  const saved = await writeLibraryItem("screens", {
    id: config.id,
    name: config.name,
    config
  });
  return saved.path || `mock/screens/${saved.id}.json`;
}

async function exitEditMode(): Promise<void> {
  if (!editMode.value || exitingEdit.value) {
    return;
  }
  exitingEdit.value = true;
  note.value = "正在退出编辑：保存最新版本并刷新预览…";
  try {
    const committed = await commitEditSession();
    if (!committed) {
      return;
    }

    let snapshotPath: string | null = null;
    try {
      snapshotPath = await autoSaveSnapshotOnExit();
    } catch (error) {
      note.value = error instanceof Error ? error.message : "自动保存快照失败";
      // 预览已提交时仍允许退出，避免卡在编辑态
    }

    chatOpen.value = false;
    selectedWidgetId.value = "";
    htmlSelectedPanel.value = null;
    regionCaptureActive.value = false;
    pendingRegionCapture.value = null;
    editMode.value = false;

    if (isHtmlPreview.value) {
      reloadHtmlPreview();
      note.value = "已退出编辑，预览已刷新为最新素材。";
    } else {
      // commitEditSession 已 publish 落盘；remount 确保退出后预览为最新版
      previewRevision.value += 1;
      note.value = snapshotPath
        ? `已退出编辑，预览已更新为最新配置，并自动保存快照 ${snapshotPath}。`
        : "已退出编辑，预览已更新为最新配置。";
    }
  } finally {
    exitingEdit.value = false;
  }
}

function openEditChat(): void {
  if (!editMode.value) {
    enterEditMode();
  }
  chatOpen.value = true;
}

/** 打开前写入 transfer 快照，独立页按 URL 精确加载当前大屏（避免共享 key / 弹窗浏览器上下文不一致）。 */
function openStandalonePreview(): void {
  const html = htmlPreview.value;
  let transferId = "";
  if (html !== null) {
    const liveSrc = htmlFrameSrc.value || html.previewUrl;
    const [pathPart = "", query = ""] = liveSrc.split("?");
    const params = new URLSearchParams(query);
    params.delete("edit");
    const q = params.toString();
    transferId = writePreviewTransfer({
      type: "html",
      state: {
        id: html.id,
        name: html.name,
        previewUrl: q === "" ? pathPart : `${pathPart}?${q}`
      }
    });
  } else if (validConfig.value !== null) {
    const screenConfig = toRaw(validConfig.value) as ScreenConfig;
    transferId = writePreviewTransfer({
      type: "screen",
      config: screenConfig
    });
  } else {
    note.value = "当前没有可打开的预览大屏。";
    return;
  }

  const url = `${window.location.origin}${window.location.pathname}#/preview?transfer=${encodeURIComponent(transferId)}`;
  // 用 <a target=_blank> 触发：保留用户点击手势、不离开工作台；不用 noopener 以便同浏览器上下文读 localStorage
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "opener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function closeEditChat(): void {
  chatOpen.value = false;
}

function clearRegionAttachment(): void {
  pendingRegionCapture.value = null;
}

function startRegionCapture(): void {
  if (!editMode.value) {
    enterEditMode();
  }
  if (chatOpen.value) {
    chatOpen.value = false;
  }
  regionCaptureActive.value = true;
  note.value = "框选模式：在预览上拖拽选择需要改动的区域，Esc 取消。";
}

function cancelRegionCapture(): void {
  regionCaptureActive.value = false;
  note.value = "已取消框选。";
}

async function onRegionCaptureComplete(stageRect: CanvasRect): Promise<void> {
  if (regionCapturing.value) {
    return;
  }
  regionCapturing.value = true;
  regionCaptureActive.value = false;
  note.value = "正在截取框选区域…";
  try {
    if (isHtmlPreview.value) {
      await captureHtmlRegion(stageRect);
    } else {
      await captureScreenRegion(stageRect);
    }
  } catch (error) {
    note.value = error instanceof Error ? error.message : "框选截图失败";
  } finally {
    regionCapturing.value = false;
  }
}

async function captureScreenRegion(stageRect: CanvasRect): Promise<void> {
  const config = validConfig.value;
  const stage = previewStage.value;
  if (config === null || stage === null) {
    throw new Error("预览未就绪，无法框选。");
  }
  const canvasElement = stage.querySelector<HTMLElement>(".canvas");
  if (canvasElement === null) {
    throw new Error("未找到大屏画布节点。");
  }

  const placement = resolveCanvasPlacement(
    config.viewport,
    stage.clientWidth,
    stage.clientHeight
  );
  const canvasRect = stageRectToCanvasRect(stageRect, placement, config.viewport);
  const hits = hitTestWidgets(config.widgets, canvasRect);
  const primaryWidgetId = hits[0]?.id ?? null;
  const tokens = config.theme.tokens ?? {};
  const imageDataUrl = await captureScreenCanvasRegion(canvasElement, canvasRect, {
    viewport: config.viewport,
    widgets: config.widgets,
    ...(tokens["color.background"] === undefined ? {} : { backgroundColor: tokens["color.background"] }),
    ...(tokens["image.background"] === undefined ? {} : { backgroundImage: tokens["image.background"] }),
    ...(tokens["color.accent"] === undefined ? {} : { accentColor: tokens["color.accent"] })
  });
  const result: RegionCaptureResult = {
    canvasRect,
    imageDataUrl,
    hits,
    primaryWidgetId,
    note: primaryWidgetId === null
      ? `已截取区域 ${String(canvasRect.width)}×${String(canvasRect.height)}，未命中模块。`
      : `已截取区域并命中「${primaryWidgetId}」。`
  };
  pendingRegionCapture.value = result;
  if (primaryWidgetId !== null) {
    selectedWidgetId.value = primaryWidgetId;
    syncEditRoleForWidget(primaryWidgetId);
  }
  chatOpen.value = true;
  note.value = result.note;
  if (widgetInstruction.value.trim() === "" || widgetInstruction.value === "改成折线图") {
    widgetInstruction.value = "请根据框选区域修正样式/布局问题";
    editRoleSelection.value = "style";
  }
}

async function captureHtmlRegion(stageRect: CanvasRect): Promise<void> {
  const stage = previewStage.value;
  const frame = stage?.querySelector("iframe.html-frame") ?? null;
  if (!(frame instanceof HTMLIFrameElement)) {
    throw new Error("未找到 HTML 预览框架。");
  }
  const stageBox = stage!.getBoundingClientRect();
  const frameBox = frame.getBoundingClientRect();
  const clientRect = {
    left: stageRect.x - (frameBox.left - stageBox.left),
    top: stageRect.y - (frameBox.top - stageBox.top),
    width: stageRect.width,
    height: stageRect.height
  };
  const imageDataUrl = await captureHtmlFrameRegion(frame, clientRect);
  const result: RegionCaptureResult = {
    canvasRect: {
      x: Math.round(clientRect.left),
      y: Math.round(clientRect.top),
      width: Math.round(clientRect.width),
      height: Math.round(clientRect.height)
    },
    imageDataUrl,
    hits: [],
    primaryWidgetId: htmlSelectedPanel.value?.selector ?? null,
    note: htmlSelectedPanel.value === null
      ? "已截取 HTML 区域。建议同时点选对应板块，便于定位源码。"
      : `已截取 HTML 区域（当前板块 ${htmlSelectedPanel.value.selector}）。`
  };
  pendingRegionCapture.value = result;
  chatOpen.value = true;
  note.value = result.note;
  if (widgetInstruction.value.trim() === "") {
    widgetInstruction.value = "请根据框选区域修正该板块样式/布局";
    editRoleSelection.value = "style";
  }
}

function syncEditRoleForWidget(widgetId: string): void {
  const widget = validConfig.value?.widgets.find((item) => item.id === widgetId);
  if (widget === undefined) {
    return;
  }
  editRoleSelection.value = suggestEditRoleForWidget(widget).id;
}

function onSelectWidget(widgetId: string): void {
  selectedWidgetId.value = widgetId;
  syncEditRoleForWidget(widgetId);
  if (editMode.value) {
    chatOpen.value = true;
  }
}

function pushUndoSnapshot(config: unknown): void {
  undoStack.value = [...undoStack.value, JSON.stringify(config)];
}

function undoLastChange(): void {
  if (isHtmlPreview.value) {
    const previous = htmlUndoStack.value[htmlUndoStack.value.length - 1];
    if (previous === undefined || htmlPreview.value === null || htmlActivePath.value === "") {
      return;
    }
    htmlUndoStack.value = htmlUndoStack.value.slice(0, -1);
    htmlSourceText.value = previous;
    htmlSourceDirty.value = true;
    void writeHtmlTemplateFile(htmlPreview.value.id, htmlActivePath.value, previous)
      .then(() => {
        htmlSourceDirty.value = false;
        reloadHtmlPreview();
        note.value = "已撤回上一次 HTML 源码修改。";
        chatMessages.value = [
          ...chatMessages.value,
          {
            id: nextMessageId("assistant"),
            role: "assistant",
            content: "已撤回上一次 HTML 修改，预览已还原。",
            sourceLabel: "系统"
          }
        ];
      })
      .catch((error: unknown) => {
        note.value = error instanceof Error ? error.message : "撤回失败";
      });
    return;
  }

  const previousJson = undoStack.value[undoStack.value.length - 1];
  if (previousJson === undefined) {
    return;
  }
  undoStack.value = undoStack.value.slice(0, -1);
  const restored = loadScreenConfig(JSON.parse(previousJson) as unknown);
  if (!restored.ok) {
    note.value = "撤回失败：历史配置无法校验。";
    return;
  }
  void publish(restored.config);
  note.value = "已撤回上一次模块修改。";
  chatMessages.value = [
    ...chatMessages.value,
    {
      id: nextMessageId("assistant"),
      role: "assistant",
      content: "已撤回上一次修改，预览与配置已还原。",
      sourceLabel: "系统"
    }
  ];
}

async function applyWidgetEdit(): Promise<void> {
  if (isHtmlPreview.value) {
    await applyHtmlSourceEdit();
    return;
  }

  const config = validConfig.value;
  const instruction = widgetInstruction.value.trim();
  const region = pendingRegionCapture.value;
  if (config === null || selectedWidgetId.value === "") {
    note.value = "请先在预览里点选一个模块，或先框选区域。";
    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: "请先在预览里点选一个模块，或使用「框选问题」圈出目标区域。",
        sourceLabel: "系统"
      }
    ];
    return;
  }
  if (instruction === "" || applyingEdit.value) {
    return;
  }

  const fullInstruction = region === null
    ? instruction
    : `${buildRegionInstructionContext(region)}\n\n用户指令：${instruction}`;

  chatMessages.value = [
    ...chatMessages.value,
    {
      id: nextMessageId("user"),
      role: "user",
      content: instruction,
      ...(region === null ? {} : { imageDataUrl: region.imageDataUrl })
    }
  ];
  widgetInstruction.value = "";
  pendingRegionCapture.value = null;
  applyingEdit.value = true;

  try {
    const widgetId = selectedWidgetId.value;
    const beforeWidget = config.widgets.find((widget) => widget.id === widgetId) as unknown;
    const editRoleId = editRoleSelection.value === "auto"
      ? undefined
      : editRoleSelection.value;
    const result = await applyWidgetInstruction(
      config,
      widgetId,
      fullInstruction,
      {
        chat: chatViaDeepSeekProxy,
        ...(editRoleId === undefined ? {} : { editRoleId })
      }
    );
    note.value = result.note;

    const afterWidget = result.changed && result.config !== undefined
      ? result.config.widgets.find((widget) => widget.id === widgetId)
      : undefined;

    if (result.changed && result.config !== undefined) {
      pushUndoSnapshot(config as unknown);
      await publish(result.config, { historySource: "edit" });
    }

    const feedback = formatWidgetEditFeedback({
      ok: result.ok,
      changed: result.changed,
      note: result.note,
      sourceLabel: sourceLabel(result.source),
      beforeWidget,
      ...(afterWidget === undefined ? {} : { afterWidget }),
      ...(result.modelReply === undefined ? {} : { modelReply: result.modelReply }),
      ...(result.detail === undefined ? {} : { detail: result.detail }),
      ...(result.editRole === undefined
        ? {}
        : { editRoleLabel: `${result.editRole.label}（${result.editRole.id}）` })
    });

    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: feedback.content,
        sourceLabel: sourceLabel(result.source),
        changePreview: feedback.changePreview,
        status: feedback.status,
        ...(feedback.modelReply === undefined ? {} : { modelReply: feedback.modelReply }),
        canUndo: result.changed
      }
    ];
  } catch (error) {
    const message = error instanceof Error ? error.message : "模块对话编辑失败";
    const feedback = formatWidgetEditFeedback({
      ok: false,
      changed: false,
      note: message,
      sourceLabel: "系统",
      beforeWidget: config.widgets.find((widget) => widget.id === selectedWidgetId.value),
      ...(error instanceof Error && error.stack !== undefined ? { detail: error.stack } : {})
    });
    note.value = message;
    chatMessages.value = [
      ...chatMessages.value,
      {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: feedback.content,
        sourceLabel: "系统",
        changePreview: feedback.changePreview,
        status: feedback.status
      }
    ];
  } finally {
    applyingEdit.value = false;
  }
}

async function generate(): Promise<void> {
  if (generating.value || exitingEdit.value) {
    return;
  }

  // 生成基于退出编辑后的最新描述/预览状态：若仍在编辑态，先提交并存快照
  if (editMode.value) {
    await exitEditMode();
    if (editMode.value) {
      return;
    }
  }

  generating.value = true;
  note.value = "正在基于当前最新描述调用 DeepSeek 生成配置…";
  try {
    const result = await runScreenAgent(brief.value, { chat: chatViaDeepSeekProxy });
    note.value = result.note;
    undoStack.value = [];
    chatMessages.value = [];
    await publish(result.config, {
      remountPreview: true,
      historySource: result.source === "deepseek" ? "generate" : "sample"
    });
    generateDialogTitle.value = result.source === "deepseek" ? "DeepSeek 已生成配置" : "已回退样例配置";
    generateDialogNote.value = result.source === "deepseek"
      ? `${result.note} 预览已刷新为「${result.config.name}」，共 ${String(result.config.widgets.length)} 个模块。`
      : result.note;
    generateDialogReply.value = result.modelReply ?? "";
    generateDialogApplied.value = result.source === "deepseek";
    generateDialogOpen.value = true;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "生成配置失败";
  } finally {
    generating.value = false;
  }
}

function openDesignPicker(): void {
  if (importingDesign.value || generating.value || exitingEdit.value) {
    return;
  }
  designInput.value?.click();
}

async function onDesignSelected(event: Event): Promise<void> {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }
  const file = input.files?.[0];
  input.value = "";
  if (file === undefined || importingDesign.value) {
    return;
  }

  if (editMode.value) {
    await exitEditMode();
    if (editMode.value) {
      return;
    }
  }

  importingDesign.value = true;
  note.value = `正在按 frontend-dashboard-skills 分析设计图「${file.name}」，并由 AI 生成内部自建模版…`;
  try {
    const raster = await readDesignFile(file);
    const assetId = file.name.replace(/\.[^.]+$/, "");
    // createDesignTemplateWithAi 注入 skills/frontend-dashboard-skills 工作流约束
    const result = await createDesignTemplateWithAi(raster, assetId, {
      chat: chatViaDeepSeekProxy,
      fileName: file.name
    });

    undoStack.value = [];
    chatMessages.value = [];
    brief.value = `基于设计图「${file.name}」的大屏：${result.config.name}`;
    await publish(result.config, { remountPreview: true, historySource: "import" });

    libraryBusy.value = true;
    try {
      const description =
        typeof result.config.metadata?.description === "string" && result.config.metadata.description.trim() !== ""
          ? result.config.metadata.description
          : `由设计图「${file.name}」${result.source === "deepseek" ? "AI" : "版面检测"}生成的内部自建模版`;
      await writeLibraryItem("templates", {
        id: result.config.id,
        name: result.config.name,
        description,
        tags: ["design-import", "internal", result.source === "deepseek" ? "ai" : "heuristic"],
        config: result.config as unknown
      });
      await writeLibraryItem("screens", {
        id: result.config.id,
        name: result.config.name,
        config: result.config as unknown
      });
      await refreshTemplateItems();
      await refreshSnapshotItems();
    } catch (error) {
      note.value = `${result.note}（入库失败：${error instanceof Error ? error.message : "未知错误"}）`;
      return;
    } finally {
      libraryBusy.value = false;
    }

    note.value = `${result.note} 已写入自建模版与仓库快照，预览已更新。`;
    generateDialogTitle.value =
      result.source === "deepseek" ? "设计图 AI 已生成自建模版" : "设计图已生成自建模版（启发式）";
    generateDialogNote.value = note.value;
    generateDialogReply.value = result.modelReply ?? "";
    generateDialogApplied.value = true;
    generateDialogOpen.value = true;
  } catch (error) {
    note.value = error instanceof Error ? error.message : "设计图导入失败";
  } finally {
    importingDesign.value = false;
  }
}

async function readDesignFile(file: File): Promise<{ width: number; height: number; rgba: Uint8ClampedArray }> {
  const bitmap = await createImageBitmap(file);
  const width = bitmap.width;
  const height = bitmap.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) {
    bitmap.close();
    throw new Error("设计图无法读取");
  }
  context.drawImage(bitmap, 0, 0);
  const image = context.getImageData(0, 0, width, height);
  bitmap.close();
  return { width, height, rgba: image.data };
}

function validateText(): void {
  let parsed: unknown;
  try {
    parsed = parseJson(configText.value);
  } catch {
    validConfig.value = null;
    diagnostics.value = [
      {
        code: "SCHEMA_INVALID",
        path: "$",
        message: "配置不是合法 JSON"
      }
    ];
    return;
  }

  void applyParsed(parsed, { historySource: "validate" });
}

function parseJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}

function bootstrap(): void {
  const htmlStored = readHtmlPreview();
  if (htmlStored !== undefined) {
    applyHtmlTemplate(htmlStored);
    note.value = `已恢复 HTML 模版预览「${htmlStored.name}」。`;
    return;
  }

  const stored = readPreviewConfig();
  if (stored !== undefined) {
    const checked = loadScreenConfig(stored);
    if (checked.ok) {
      note.value = "已从浏览器会话恢复当前预览。点「历史版本」可还原更早快照。";
      skipNextHistory = true;
      void publish(checked.config);
      return;
    }
  }

  const latest = listHistoryEntries()[0];
  if (latest !== undefined) {
    const checked = loadScreenConfig(JSON.parse(latest.configJson) as unknown);
    if (checked.ok) {
      note.value = `已从本地历史恢复「${latest.label}」。`;
      skipNextHistory = true;
      void publish(checked.config);
      return;
    }
  }

  note.value = "已加载固定样例。生成或编辑后会自动记入本地历史。";
  void publish(createSampleOperationsScreen(), { historySource: "sample" });
}

watch(editMode, (editing) => {
  if (isHtmlPreview.value) {
    htmlPreviewRevision.value += 1;
    if (editing) {
      void ensureHtmlStyleContext();
    }
  }
});

const apiHealthLabel = computed(() => {
  const state = apiHealth.value;
  if (state.kind === "loading") {
    return "API …";
  }
  if (state.kind === "offline") {
    return "API offline";
  }
  const { status, postgres, redis } = state.payload;
  if (status === "ok") {
    return "API ok";
  }
  return `API degraded (pg:${postgres} redis:${redis})`;
});

const apiHealthClass = computed(() => {
  const state = apiHealth.value;
  if (state.kind === "ready" && state.payload.status === "ok") {
    return "api-health ok";
  }
  if (state.kind === "ready") {
    return "api-health degraded";
  }
  if (state.kind === "offline") {
    return "api-health offline";
  }
  return "api-health loading";
});

async function refreshApiHealth(): Promise<void> {
  apiHealthAbort?.abort();
  apiHealthAbort = new AbortController();
  apiHealth.value = await fetchApiHealth(apiHealthAbort.signal);
}

onMounted(() => {
  window.addEventListener("message", onHtmlPanelMessage);
  void refreshApiHealth();
  apiHealthTimer = window.setInterval(() => {
    void refreshApiHealth();
  }, 15000);
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onHtmlPanelMessage);
  if (apiHealthTimer !== undefined) {
    window.clearInterval(apiHealthTimer);
  }
  apiHealthAbort?.abort();
});

bootstrap();
</script>

<template>
  <div class="shell" :class="{ editing: editMode }">
    <header class="topbar">
      <div class="brand">
        <strong><a class="brand-home" href="#/">ScreenAgent</a> · 编辑器</strong>
        <span>{{ previewTitle }}</span>
        <span
          class="api-health-badge"
          :class="apiHealthClass"
          :title="apiHealth.kind === 'offline' ? apiHealth.message : apiHealthLabel"
          role="status"
        >{{ apiHealthLabel }}</span>
      </div>
      <div class="top-actions">
        <button type="button" :disabled="generating || exitingEdit" @click="generate">
          {{ generating ? "生成中…" : exitingEdit ? "保存退出中…" : "生成配置" }}
        </button>
        <button
          type="button"
          class="secondary"
          :disabled="importingDesign || generating || exitingEdit"
          @click="openDesignPicker"
        >
          {{ importingDesign ? "设计图生成中…" : "导入设计图" }}
        </button>
        <button type="button" class="secondary" @click="openSnapshotDialog">仓库快照</button>
        <button type="button" class="secondary" @click="openTemplateDialog(false)">模版库</button>
        <button type="button" class="secondary" @click="historyOpen = true">历史版本</button>
        <button
          type="button"
          class="secondary"
          :disabled="!canRestorePrevious"
          @click="restorePreviousVersion"
        >
          上一版本
        </button>
        <button
          type="button"
          class="secondary"
          :disabled="exitingEdit"
          @click="editMode ? exitEditMode() : enterEditMode()"
        >
          {{ exitingEdit ? "保存退出中…" : editMode ? "退出编辑" : "编辑模式" }}
        </button>
        <button
          v-if="editMode"
          type="button"
          class="secondary"
          :disabled="regionCapturing"
          @click="startRegionCapture"
        >
          {{ regionCaptureActive ? "框选中…" : regionCapturing ? "截取中…" : "框选问题" }}
        </button>
        <button
          v-if="editMode"
          type="button"
          class="secondary"
          @click="openEditChat"
        >
          {{ isHtmlPreview ? "模版对话" : "模块对话" }}
        </button>
        <button type="button" class="standalone" @click="openStandalonePreview">单独打开</button>
      </div>
      <input
        ref="designInput"
        class="design-file"
        type="file"
        accept="image/*"
        aria-label="设计图文件"
        @change="onDesignSelected"
      >
    </header>

    <p v-if="note !== ''" class="status-bar" role="status">{{ note }}</p>

    <main class="workspace" :class="{ split: editMode }">
      <aside v-if="editMode" class="editor-pane">
        <template v-if="isHtmlPreview">
          <section class="block">
            <h2>模块编辑</h2>
            <p class="hint">
              当前：{{ previewTitle }}。以模块清单为选中基准（旁路 meta，不改原 HTML 结构）。风格上下文：
              {{ htmlStyleContext?.stack.join(" / ") || (htmlStyleLoading ? "读取中…" : "待读取") }}。
            </p>
            <p class="hint">清单：{{ htmlModulesSummary }}</p>
            <p class="hint">
              当前模块：{{ selectedPanelLabel }}
              <template v-if="htmlSelectedPanel">（{{ htmlSelectedPanel.selector }}）</template>
            </p>
            <div class="row-actions">
              <button type="button" class="secondary" :disabled="htmlModulesLoading" @click="rediscoverHtmlModules">
                {{ htmlModulesLoading ? "处理中…" : "重新扫描模块" }}
              </button>
              <button
                type="button"
                class="secondary"
                :disabled="htmlModulesLoading || !htmlModules || htmlModules.modules.length === 0"
                @click="confirmAllHtmlModules"
              >
                确认全部草稿
              </button>
              <button
                type="button"
                class="secondary"
                :disabled="htmlModulesLoading || !htmlSelectedPanel"
                @click="confirmSelectedAsModule"
              >
                确认当前为模块
              </button>
            </div>
            <div class="row-actions">
              <button type="button" class="secondary" :disabled="htmlStyleLoading" @click="ensureHtmlStyleContext(true)">
                {{ htmlStyleLoading ? "读取中…" : "重新读取风格上下文" }}
              </button>
              <button type="button" class="secondary" @click="openEditChat">模版对话</button>
              <button type="button" class="secondary" @click="reloadHtmlPreview">刷新预览</button>
            </div>
            <ul v-if="htmlModules && htmlModules.modules.length > 0" class="module-list">
              <li v-for="item in htmlModules.modules" :key="item.id">
                <strong>{{ item.label }}</strong>
                <span>{{ item.status }} · {{ item.role }}</span>
              </li>
            </ul>
          </section>

          <section class="block grow">
            <div class="block-heading">
              <h2>源码（高级）</h2>
              <label class="file-picker compact">
                <select
                  :value="htmlActivePath"
                  :disabled="htmlSourceLoading || htmlFiles.length === 0"
                  aria-label="HTML 源码文件"
                  @change="htmlPreview && openHtmlSourceFile(htmlPreview.id, ($event.target as HTMLSelectElement).value)"
                >
                  <option v-if="htmlFiles.length === 0" value="">暂无源码文件</option>
                  <option v-for="file in htmlFiles" :key="file.path" :value="file.path">
                    {{ file.path }}
                  </option>
                </select>
              </label>
            </div>
            <textarea
              :value="htmlSourceText"
              :disabled="htmlSourceLoading || htmlActivePath === ''"
              aria-label="HTML 模版源码"
              spellcheck="false"
              @input="onHtmlSourceInput(($event.target as HTMLTextAreaElement).value)"
            />
            <div class="block-heading">
              <p class="hint">{{ htmlSourceDirty ? "有未保存修改" : "板块对话会自动写回入口 HTML" }}</p>
              <button
                type="button"
                class="secondary"
                :disabled="htmlSourceSaving || htmlActivePath === ''"
                @click="saveHtmlSource"
              >
                {{ htmlSourceSaving ? "保存中…" : "保存源码" }}
              </button>
            </div>
          </section>
        </template>

        <template v-else>
          <section class="block">
            <h2>描述</h2>
            <textarea v-model="brief" class="brief" aria-label="大屏描述" />
            <p class="note">{{ note }}</p>
            <p class="hint">当前模块：{{ selectedLabel }}。点选右侧预览模块可打开对话微调。</p>
          </section>

          <section class="block grow">
            <div class="block-heading">
              <h2>配置与诊断</h2>
              <button type="button" class="secondary" @click="validateText">校验</button>
            </div>
            <textarea v-model="configText" aria-label="Screen 配置 JSON" spellcheck="false" />
            <p class="hint">修改 JSON 后点校验。把 dataSourceRef 改成不存在的 id，可看到错误码和路径。</p>
            <ul v-if="diagnostics.length > 0" class="diagnostics">
              <li v-for="(item, index) in diagnostics" :key="`${item.code}-${item.path}-${index}`">
                <code>{{ item.code }}</code>
                <span>{{ item.path }}</span>
                <p>{{ item.message }}</p>
              </li>
            </ul>
            <p v-else class="ok">校验通过</p>
          </section>
        </template>
      </aside>

      <section class="preview-pane">
        <div v-if="editMode" class="preview-heading">
          <h2>{{ previewTitle }}</h2>
          <p class="hint">
            {{
              regionCaptureActive
                ? "拖拽框选需要改动的区域，松开后将截图并打开对话"
                : isHtmlPreview
                  ? "点击板块选中，或点「框选问题」圈出位置后再对话修改"
                  : "点选模块，或点「框选问题」圈出区域后让 AI 定位修改"
            }}
          </p>
        </div>
        <div ref="previewStage" class="stage" :class="{ immersive: !editMode }">
          <iframe
            v-if="htmlPreview"
            :key="`html-${htmlPreviewRevision}-${htmlPreview.id}-${editMode ? 'edit' : 'view'}`"
            class="html-frame"
            :src="htmlFrameSrc"
            :title="htmlPreview.name"
          />
          <ScreenView
            v-else-if="validConfig"
            :key="`screen-${previewRevision}-${validConfig.id}`"
            :config="validConfig"
            :selectable="editMode && !regionCaptureActive"
            :selected-id="selectedWidgetId"
            @select="onSelectWidget"
          />
          <p v-else class="blocked">配置未通过校验，预览已停止。运行时不会猜测修复。</p>
          <RegionCaptureOverlay
            :active="regionCaptureActive"
            @cancel="cancelRegionCapture"
            @complete="onRegionCaptureComplete"
          />
        </div>
      </section>
    </main>

    <EditChatDialog
      :open="chatOpen"
      :title="editChatTitle"
      :empty-hint="editChatEmptyHint"
      :placeholder="editChatPlaceholder"
      :selected-label="selectedLabel"
      :selected-ready="chatSelectedReady"
      :applying="applyingEdit"
      :can-undo="canUndo"
      :messages="chatMessages"
      :draft="widgetInstruction"
      :edit-role="editRoleSelection"
      :edit-roles="editRoleOptions"
      :attachment="chatAttachment"
      @close="closeEditChat"
      @update:draft="widgetInstruction = $event"
      @update:edit-role="editRoleSelection = $event"
      @send="applyWidgetEdit"
      @undo="undoLastChange"
      @clear-attachment="clearRegionAttachment"
    />

    <GenerateResultDialog
      :open="generateDialogOpen"
      :title="generateDialogTitle"
      :note="generateDialogNote"
      :model-reply="generateDialogReply"
      :applied="generateDialogApplied"
      @close="generateDialogOpen = false"
      @save-snapshot="openSnapshotFromGenerate"
      @save-template="openTemplateFromGenerate"
    />

    <HistoryDialog
      :open="historyOpen"
      :entries="historyEntries"
      :current-config-json="configText"
      @close="historyOpen = false"
      @restore="restoreHistoryEntry"
      @clear="clearAllHistory"
    />

    <SnapshotDialog
      :open="snapshotOpen"
      :items="snapshotItems"
      :current-name="currentScreenName"
      :current-id="currentScreenId"
      :busy="libraryBusy"
      @close="snapshotOpen = false"
      @save="saveSnapshot"
      @load="loadSnapshot"
    />

    <TemplateLibraryDialog
      :open="templateOpen"
      :items="templateItems"
      :current-name="currentScreenName"
      :current-id="currentScreenId"
      :busy="libraryBusy"
      :prefer-create="templatePreferCreate"
      @close="templateOpen = false; templatePreferCreate = false"
      @refresh="refreshTemplateItems"
      @apply="applyTemplate"
      @create="createTemplate"
      @update="updateTemplate"
      @remove="removeTemplate"
    />
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-rows: 56px auto minmax(0, 1fr);
  height: 100%;
  overflow: hidden;
  background: #050b16;
}

.status-bar {
  margin: 0;
  padding: 8px 20px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(14, 116, 144, 0.18);
  color: #e0f2fe;
  font-size: 13px;
  line-height: 1.45;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(7, 13, 24, 0.92);
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.brand-home {
  color: inherit;
  text-decoration: none;
}

.brand-home:hover {
  color: #7dd3fc;
}

.brand span {
  overflow: hidden;
  color: #94a3b8;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.api-health-badge {
  flex: none;
  overflow: visible;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 999px;
  padding: 2px 10px;
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
}

.api-health-badge.ok {
  border-color: rgba(16, 185, 129, 0.55);
  color: #6ee7b7;
}

.api-health-badge.degraded {
  border-color: rgba(245, 158, 11, 0.55);
  color: #fcd34d;
}

.api-health-badge.offline {
  border-color: rgba(248, 113, 113, 0.55);
  color: #fca5a5;
}

.top-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.standalone {
  border: 0;
  background: transparent;
  color: #7dd3fc;
  font-size: 13px;
  text-decoration: none;
  padding: 8px 10px;
  cursor: pointer;
}

.standalone:hover {
  color: #bae6fd;
}

.workspace {
  min-height: 0;
  min-width: 0;
}

.workspace.split {
  display: grid;
  grid-template-columns: minmax(320px, 420px) minmax(0, 1fr);
}

.editor-pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
  padding: 16px;
  overflow: auto;
  border-right: 1px solid rgba(148, 163, 184, 0.16);
  background: #070d18;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.block.grow {
  flex: 1;
  min-height: 240px;
}

.block-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.file-picker {
  display: grid;
  gap: 6px;
  color: #94a3b8;
  font-size: 13px;
}

.file-picker.compact {
  min-width: 180px;
}

.file-picker select {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.module-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  max-height: 160px;
  overflow: auto;
  display: grid;
  gap: 6px;
}

.module-list li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 6px;
  font-size: 12px;
  color: #cbd5e1;
}

.module-list strong {
  color: #e2e8f0;
  font-weight: 600;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.block h2,
.preview-heading h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
}

.brief {
  flex: none;
  min-height: 120px;
  max-height: 180px;
}

.preview-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: #050b16;
}

.workspace:not(.split) .preview-pane {
  height: 100%;
}

.preview-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px 0;
}

.stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.html-frame {
  width: 100%;
  height: 100%;
  border: 0;
  background: #050b16;
}

.stage.immersive {
  border-radius: 0;
}

.workspace.split .stage {
  margin: 12px 16px 16px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.12);
}

.note,
.hint,
.blocked,
.ok {
  margin: 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.5;
}

.blocked {
  padding: 24px;
}

.design-file {
  display: none;
}

.diagnostics {
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: auto;
  max-height: 160px;
}

.diagnostics li {
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(248, 113, 113, 0.08);
}

.diagnostics code {
  margin-right: 8px;
  color: #fda4af;
}

.diagnostics span {
  color: #7dd3fc;
}

.diagnostics p {
  margin: 6px 0 0;
}

.ok {
  color: #86efac;
}

@media (max-width: 960px) {
  .workspace.split {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(280px, 40%) minmax(0, 1fr);
  }

  .editor-pane {
    border-right: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  }
}
</style>
