<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { ensureApiProjectId } from "../api/screens-client";
import {
  listComponents,
  modifyProject,
  rollbackProject,
  type ComponentInfo,
  type ModifyResult
} from "../api/modify-client";

const props = defineProps<{
  projectId: string;
  projectName?: string;
}>();

const loading = ref(false);
const message = ref("");
const components = ref<ComponentInfo[]>([]);
const selectedId = ref("");
const instruction = ref("将图表改为平滑折线图，其他区域保持不变");
const lastResult = ref<ModifyResult | null>(null);

async function resolveApiProject(): Promise<string | null> {
  const linked = await ensureApiProjectId(
    props.projectId,
    props.projectName ?? props.projectId
  );
  if (!linked.ok) {
    message.value = `API 离线或失败：${linked.message}`;
    return null;
  }
  return linked.projectId;
}

async function refresh(): Promise<void> {
  loading.value = true;
  message.value = "";
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    components.value = [];
    return;
  }
  const result = await listComponents(pid);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    components.value = [];
    return;
  }
  components.value = result.data;
  if (!selectedId.value && result.data[0]) {
    selectedId.value = result.data[0].id;
  }
}

async function onModify(): Promise<void> {
  loading.value = true;
  message.value = "";
  lastResult.value = null;
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  if (!selectedId.value) {
    loading.value = false;
    message.value = "请选择 component_id";
    return;
  }
  const result = await modifyProject(pid, {
    instruction: instruction.value,
    component_id: selectedId.value
  });
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  lastResult.value = result.data;
  message.value = `已修改：${result.data.diff_summary}`;
}

async function onRollback(): Promise<void> {
  loading.value = true;
  message.value = "";
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await rollbackProject(pid);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  message.value = `已回滚：${result.data.restored_from}`;
  lastResult.value = null;
}

onMounted(() => {
  void refresh();
});

watch(
  () => props.projectId,
  () => {
    void refresh();
  }
);
</script>

<template>
  <section class="mod-panel">
    <h2>局部修改（Phase 8）</h2>
    <label class="field">
      <span>组件</span>
      <select v-model="selectedId" :disabled="loading || !components.length">
        <option disabled value="">选择 component_id</option>
        <option v-for="c in components" :key="c.id" :value="c.id">
          {{ c.id }} · {{ c.type }} · {{ c.name }}
        </option>
      </select>
    </label>
    <label class="field">
      <span>指令</span>
      <textarea v-model="instruction" rows="3" />
    </label>
    <div class="actions">
      <button class="btn" type="button" :disabled="loading" @click="onModify">
        Modify
      </button>
      <button class="btn secondary" type="button" :disabled="loading" @click="onRollback">
        Rollback
      </button>
      <button class="btn secondary" type="button" :disabled="loading" @click="refresh">
        Refresh
      </button>
    </div>
    <p v-if="message" class="msg">{{ message }}</p>
    <ul v-if="lastResult" class="meta">
      <li v-for="f in lastResult.changed_files" :key="f">{{ f }}</li>
      <li class="muted">{{ lastResult.before_sha }} → {{ lastResult.after_sha }}</li>
    </ul>
  </section>
</template>

<style scoped>
.mod-panel {
  margin-top: 16px;
  display: grid;
  gap: 10px;
}

.mod-panel h2 {
  margin: 0;
  font-size: 14px;
}

.field {
  display: grid;
  gap: 6px;
  font-size: 12px;
  color: #94a3b8;
}

.field select,
.field textarea {
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #0b172a;
  color: #e2e8f0;
  padding: 8px 10px;
  font: inherit;
}

.field textarea {
  resize: vertical;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  border: 0;
  border-radius: 8px;
  padding: 7px 12px;
  background: #38bdf8;
  color: #041018;
  font-weight: 700;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn.secondary {
  background: transparent;
  color: #d7e6f5;
  border: 1px solid rgba(148, 163, 184, 0.35);
}

.msg {
  margin: 0;
  font-size: 13px;
  color: #7dd3fc;
}

.meta {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
  font-size: 12px;
}

.muted {
  color: #94a3b8;
}
</style>
