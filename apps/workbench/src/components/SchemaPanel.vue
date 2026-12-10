<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  confirmScreenSchema,
  ensureApiProjectId,
  generateFromText,
  listProjectScreens,
  validateScreenSchema,
  type ScreenSchemaRecord
} from "../api/screens-client";

const props = defineProps<{
  projectId: string;
  projectName?: string;
}>();

const loading = ref(false);
const message = ref("");
const apiProjectId = ref("");
const requirement = ref("做一个暗色科技风三栏运行总览大屏，左侧 KPI，中央地图");
const latest = ref<ScreenSchemaRecord | null>(null);
const validationErrors = ref<Array<{ path: string; message: string }>>([]);

async function resolveApiProject(): Promise<string | null> {
  const linked = await ensureApiProjectId(
    props.projectId,
    props.projectName ?? props.projectId
  );
  if (!linked.ok) {
    message.value = `API 离线或失败：${linked.message}`;
    apiProjectId.value = "";
    return null;
  }
  apiProjectId.value = linked.projectId;
  return linked.projectId;
}

const regions = computed(() => {
  const layout = latest.value?.schema_json.layout as
    | { regions?: Array<{ id: string; name?: string; type?: string }> }
    | undefined;
  return layout?.regions ?? [];
});

const components = computed(() => {
  const list = latest.value?.schema_json.components as
    | Array<{ id: string; name?: string; type?: string }>
    | undefined;
  return list ?? [];
});

const uncertainties = computed(() => {
  const list = latest.value?.schema_json.uncertainties;
  return Array.isArray(list) ? list : [];
});

const confirmation = computed(() => {
  const conf = latest.value?.schema_json.confirmation as
    | { status?: string; at?: string }
    | undefined;
  return conf?.status ?? "—";
});

async function refresh(): Promise<void> {
  loading.value = true;
  message.value = "";
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    latest.value = null;
    return;
  }
  const result = await listProjectScreens(pid);
  loading.value = false;
  if (!result.ok) {
    message.value = `API 离线或失败：${result.message}`;
    latest.value = null;
    return;
  }
  latest.value = result.data[0] ?? null;
  if (!latest.value) {
    message.value = "尚无 Schema，可从文字生成（Mock Provider）。";
  }
}

async function onGenerate(): Promise<void> {
  loading.value = true;
  message.value = "";
  validationErrors.value = [];
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await generateFromText(pid, requirement.value);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  latest.value = result.data;
  message.value = `已生成 Schema v${result.data.version}`;
}

async function onValidate(): Promise<void> {
  if (!latest.value) {
    return;
  }
  loading.value = true;
  const result = await validateScreenSchema(latest.value.id);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  validationErrors.value = result.data.errors;
  message.value = result.data.ok ? "校验通过" : "校验失败";
}

async function onConfirm(): Promise<void> {
  if (!latest.value) {
    return;
  }
  loading.value = true;
  const result = await confirmScreenSchema(latest.value.id);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  latest.value = result.data;
  message.value = "已确认 Schema（新版本）";
}

watch(
  () => props.projectId,
  () => {
    void refresh();
  },
  { immediate: true }
);
</script>

<template>
  <section class="schema-panel">
    <div class="head">
      <h2>Screen Schema</h2>
      <button type="button" class="secondary" :disabled="loading" @click="refresh">
        刷新
      </button>
    </div>
    <p class="muted">
      对接 `/api/v1/screens*`（Mock 分析）。工作区：{{ projectName || projectId }}
      <template v-if="apiProjectId"> · API project {{ apiProjectId }}</template>
    </p>

    <label class="field">
      <span>文字需求</span>
      <textarea v-model="requirement" rows="3" />
    </label>

    <div class="actions">
      <button type="button" :disabled="loading" @click="onGenerate">从文字生成</button>
      <button
        type="button"
        class="secondary"
        :disabled="loading || !latest"
        @click="onValidate"
      >
        校验
      </button>
      <button
        type="button"
        class="secondary"
        :disabled="loading || !latest || confirmation === 'confirmed'"
        @click="onConfirm"
      >
        确认 Schema
      </button>
    </div>

    <p v-if="message" class="status">{{ message }}</p>

    <template v-if="latest">
      <p class="meta">
        v{{ latest.version }} · {{ latest.source_type }} · confirmation={{ confirmation }}
      </p>
      <h3>Regions</h3>
      <ul>
        <li v-for="region in regions" :key="region.id">
          {{ region.id }}
          <span class="muted">{{ region.name || region.type }}</span>
        </li>
      </ul>
      <h3>Components</h3>
      <ul>
        <li v-for="comp in components" :key="comp.id">
          {{ comp.id }}
          <span class="muted">{{ comp.name || comp.type }}</span>
        </li>
      </ul>
      <h3>Uncertainties</h3>
      <ul>
        <li v-for="(item, idx) in uncertainties" :key="idx">{{ item }}</li>
      </ul>
    </template>

    <ul v-if="validationErrors.length" class="errors">
      <li v-for="(err, idx) in validationErrors" :key="idx">
        <code>{{ err.path }}</code>: {{ err.message }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.schema-panel {
  display: grid;
  gap: 10px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h2,
h3 {
  margin: 0;
  font-size: 14px;
}

.muted {
  margin: 0;
  color: #94a3b8;
  font-size: 12px;
}

.field {
  display: grid;
  gap: 6px;
  color: #94a3b8;
  font-size: 12px;
}

textarea {
  min-height: 72px;
  flex: none;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status,
.meta {
  margin: 0;
  font-size: 13px;
}

ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}

.errors {
  color: #fca5a5;
}

code {
  color: #7dd3fc;
}
</style>
