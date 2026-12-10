<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { resolveLibraryOrigin, suggestLibraryId, type LibraryItem } from "./mock-library-client";

const props = withDefaults(defineProps<{
  open: boolean;
  items: readonly LibraryItem[];
  currentName: string;
  currentId: string;
  busy: boolean;
  preferCreate?: boolean;
  /** 打开时默认标签 */
  initialTab?: "internal" | "external";
}>(), {
  preferCreate: false,
  initialTab: "internal"
});

const emit = defineEmits<{
  close: [];
  refresh: [];
  apply: [id: string];
  create: [payload: { id: string; name: string; description: string; tags: string[] }];
  update: [payload: { id: string; name: string; description: string; tags: string[] }];
  remove: [id: string];
}>();

const activeTab = ref<"internal" | "external">("internal");
const query = ref("");
const editingId = ref<string | null>(null);
const draftId = ref("");
const draftName = ref("");
const draftDescription = ref("");
const draftTags = ref("");
const formMode = ref<"create" | "edit" | null>(null);

watch(
  () => props.open,
  (open) => {
    if (open) {
      activeTab.value = props.preferCreate ? "internal" : props.initialTab;
      emit("refresh");
      if (props.preferCreate) {
        startCreate();
      } else {
        resetForm();
      }
    }
  }
);

const scopedItems = computed(() =>
  props.items.filter((item) => resolveLibraryOrigin(item) === activeTab.value)
);

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (q === "") {
    return scopedItems.value;
  }
  return scopedItems.value.filter((item) => {
    const tags = (item.tags ?? []).join(" ");
    const hay = `${item.name} ${item.id} ${item.description ?? ""} ${tags}`.toLowerCase();
    return hay.includes(q);
  });
});

const tabHint = computed(() =>
  activeTab.value === "internal"
    ? "平台自有 ScreenConfig 模版：可存当前预览、一键套用到运行时。"
    : "外部 HTML/资源包素材库。完整导入（AI 重构为内部模版结构、样式对齐）后续再开发；当前仅支持临时预览。"
);

function resetForm(): void {
  formMode.value = null;
  editingId.value = null;
  draftId.value = suggestLibraryId(props.currentId || props.currentName);
  draftName.value = props.currentName;
  draftDescription.value = "";
  draftTags.value = "";
}

function startCreate(): void {
  activeTab.value = "internal";
  formMode.value = "create";
  editingId.value = null;
  draftId.value = suggestLibraryId(props.currentId || props.currentName);
  draftName.value = props.currentName;
  draftDescription.value = "";
  draftTags.value = "";
}

function startEdit(item: LibraryItem): void {
  formMode.value = "edit";
  editingId.value = item.id;
  draftId.value = item.id;
  draftName.value = item.name;
  draftDescription.value = item.description ?? "";
  draftTags.value = (item.tags ?? []).join(", ");
}

function parseTags(value: string): string[] {
  return value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

function submitForm(): void {
  const payload = {
    id: draftId.value.trim(),
    name: draftName.value.trim(),
    description: draftDescription.value.trim(),
    tags: parseTags(draftTags.value)
  };
  if (payload.id === "" || payload.name === "") {
    return;
  }
  if (formMode.value === "edit") {
    emit("update", payload);
  } else {
    emit("create", payload);
  }
}

function onOverlayClick(event: MouseEvent): void {
  if (event.target === event.currentTarget) {
    emit("close");
  }
}

function formatLabel(item: LibraryItem): string {
  if (resolveLibraryOrigin(item) === "external") {
    return "外部素材 · HTML";
  }
  return "自建模版 · ScreenConfig";
}
</script>

<template>
  <div
    v-if="open"
    class="overlay"
    role="dialog"
    aria-modal="true"
    aria-label="模版库"
    @click="onOverlayClick"
  >
    <div class="dialog">
      <header>
        <div>
          <strong>模版库</strong>
          <p>{{ tabHint }}</p>
        </div>
        <div class="header-actions">
          <button
            v-if="activeTab === 'internal'"
            type="button"
            class="secondary"
            :disabled="busy"
            @click="startCreate"
          >
            存为自建模版
          </button>
          <button type="button" class="secondary" @click="emit('close')">关闭</button>
        </div>
      </header>

      <div class="tabs" role="tablist" aria-label="模版类型">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'internal'"
          :class="{ active: activeTab === 'internal' }"
          @click="activeTab = 'internal'; resetForm()"
        >
          自建模版
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'external'"
          :class="{ active: activeTab === 'external' }"
          @click="activeTab = 'external'; resetForm()"
        >
          外部导入
        </button>
      </div>

      <p v-if="activeTab === 'external'" class="roadmap">
        后续计划：外部模版经 AI 重构为内部 ScreenConfig / Widget 结构，保留视觉风格后再入库。
        当前 BigDataView 等资源仅作素材预览，不与自建模版混用套用流程。
      </p>

      <input
        v-model="query"
        class="search"
        aria-label="搜索模版"
        :placeholder="activeTab === 'internal' ? '搜索自建模版…' : '搜索外部素材…'"
      >

      <section v-if="formMode !== null && activeTab === 'internal'" class="form">
        <h3>{{ formMode === "edit" ? "编辑自建模版" : "新增自建模版（来自当前 ScreenConfig 预览）" }}</h3>
        <label>
          <span>名称</span>
          <input v-model="draftName" aria-label="模版名称">
        </label>
        <label>
          <span>id</span>
          <input v-model="draftId" :disabled="formMode === 'edit'" aria-label="模版 id">
        </label>
        <label>
          <span>描述</span>
          <input v-model="draftDescription" aria-label="模版描述">
        </label>
        <label>
          <span>标签（逗号分隔）</span>
          <input v-model="draftTags" aria-label="模版标签">
        </label>
        <div class="form-actions">
          <button type="button" class="secondary" @click="resetForm">取消</button>
          <button type="button" :disabled="busy" @click="submitForm">
            {{ busy ? "处理中…" : "保存" }}
          </button>
        </div>
      </section>

      <p v-if="filtered.length === 0" class="empty">
        {{
          activeTab === "internal"
            ? "暂无自建模版。可先生成/编辑大屏，再点「存为自建模版」。"
            : "暂无外部素材。本地执行 pnpm templates:import-bigdataview 后会出现在此（完整导入功能后续开发）。"
        }}
      </p>
      <ul v-else class="list">
        <li v-for="item in filtered" :key="item.id">
          <div class="meta">
            <strong>{{ item.name }}</strong>
            <span>{{ item.id }} · {{ formatLabel(item) }}</span>
            <p>{{ item.description || "暂无描述" }}</p>
            <div v-if="(item.tags ?? []).length > 0" class="tags">
              <em v-for="tag in item.tags" :key="tag">{{ tag }}</em>
            </div>
          </div>
          <div class="row-actions">
            <template v-if="activeTab === 'internal'">
              <button type="button" :disabled="busy" @click="emit('apply', item.id)">套用</button>
              <button type="button" class="secondary" :disabled="busy" @click="startEdit(item)">编辑</button>
              <button type="button" class="secondary" :disabled="busy" @click="emit('remove', item.id)">删除</button>
            </template>
            <template v-else>
              <button type="button" :disabled="busy" @click="emit('apply', item.id)">临时预览</button>
              <button type="button" class="secondary" :disabled="busy" @click="startEdit(item)">改元数据</button>
              <button type="button" class="secondary" disabled title="后续实现：AI 重构为内部模版结构">
                转为自建（后续）
              </button>
              <button type="button" class="secondary" :disabled="busy" @click="emit('remove', item.id)">删除</button>
            </template>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 46;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(2, 8, 18, 0.72);
}

.dialog {
  display: grid;
  gap: 14px;
  width: min(800px, 100%);
  max-height: min(85vh, 860px);
  overflow: auto;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  background: #0b1524;
}

header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

header p,
.empty,
.roadmap {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.5;
}

.roadmap {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px dashed rgba(251, 191, 36, 0.35);
  background: rgba(251, 191, 36, 0.06);
  color: #fde68a;
}

.tabs {
  display: flex;
  gap: 8px;
}

.tabs button {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 999px;
  padding: 8px 14px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  cursor: pointer;
}

.tabs button.active {
  border-color: rgba(56, 189, 248, 0.55);
  background: rgba(56, 189, 248, 0.12);
  color: #e0f2fe;
}

.header-actions,
.form-actions,
.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.search,
.form input {
  width: 100%;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.form {
  display: grid;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.form h3 {
  margin: 0;
  font-size: 14px;
}

label {
  display: grid;
  gap: 6px;
  color: #94a3b8;
  font-size: 13px;
}

.list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 10px;
}

.list li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.meta {
  min-width: 0;
}

.meta span,
.meta p {
  color: #94a3b8;
  font-size: 12px;
}

.meta p {
  margin: 6px 0;
  line-height: 1.45;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tags em {
  font-style: normal;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
  font-size: 12px;
}

@media (max-width: 720px) {
  .list li {
    flex-direction: column;
  }
}
</style>
