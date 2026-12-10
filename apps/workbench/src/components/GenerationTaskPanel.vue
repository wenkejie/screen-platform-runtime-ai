<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { ensureApiProjectId } from "../api/screens-client";
import {
  approveGenerationTask,
  cancelGenerationTask,
  createGenerationTask,
  generationEventsUrl,
  getGenerationTask,
  type GenerationTask
} from "../api/generation-client";
import StatusPill from "./StatusPill.vue";

const props = defineProps<{
  projectId: string;
  projectName?: string;
}>();

const loading = ref(false);
const message = ref("");
const text = ref("生成暗色科技风运行总览大屏，左侧 KPI，中央地图");
const task = ref<GenerationTask | null>(null);
const eventLines = ref<string[]>([]);
let source: EventSource | null = null;

function appendEvent(name: string, data: string): void {
  eventLines.value = [`${name}: ${data}`, ...eventLines.value].slice(0, 80);
}

function closeSource(): void {
  if (source) {
    source.close();
    source = null;
  }
}

function attachSse(taskId: string): void {
  closeSource();
  const url = generationEventsUrl(taskId);
  source = new EventSource(url);
  const names = [
    "task_started",
    "agent_started",
    "progress",
    "approval_required",
    "task_completed",
    "task_failed",
    "task_cancelled"
  ];
  for (const name of names) {
    source.addEventListener(name, (ev) => {
      appendEvent(name, (ev as MessageEvent).data);
      void refreshTask(taskId);
    });
  }
  source.onerror = () => {
    appendEvent("sse", "connection error / closed");
  };
}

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

async function refreshTask(taskId: string): Promise<void> {
  const result = await getGenerationTask(taskId);
  if (result.ok) {
    task.value = result.data;
  }
}

async function startTask(): Promise<void> {
  loading.value = true;
  message.value = "";
  eventLines.value = [];
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const created = await createGenerationTask({
    project_id: pid,
    text: text.value.trim() || "生成大屏"
  });
  loading.value = false;
  if (!created.ok) {
    message.value = created.message;
    task.value = null;
    return;
  }
  task.value = created.data;
  message.value = `任务已创建：${created.data.id}`;
  attachSse(created.data.id);
  void pollUntilTerminal(created.data.id);
}

async function pollUntilTerminal(taskId: string): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    await refreshTask(taskId);
    const status = task.value?.status;
    if (
      status === "awaiting_approval" ||
      status === "succeeded" ||
      status === "failed" ||
      status === "cancelled"
    ) {
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

async function onApprove(): Promise<void> {
  if (!task.value) return;
  loading.value = true;
  const result = await approveGenerationTask(task.value.id, true);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  task.value = result.data;
  message.value = "已批准，等待完成…";
  for (let i = 0; i < 40; i += 1) {
    await refreshTask(task.value.id);
    if (task.value?.status === "succeeded" || task.value?.status === "failed") {
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function onCancel(): Promise<void> {
  if (!task.value) return;
  loading.value = true;
  const result = await cancelGenerationTask(task.value.id);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  task.value = result.data;
  message.value = "任务已取消";
  closeSource();
}

onUnmounted(() => {
  closeSource();
});
</script>

<template>
  <section class="gen-panel">
    <h2>生成任务（Phase 6）</h2>
    <label class="field">
      <span>文本需求</span>
      <textarea v-model="text" rows="3" />
    </label>
    <div class="actions">
      <button class="btn" type="button" :disabled="loading" @click="startTask">
        创建 text 任务
      </button>
      <button
        class="btn secondary"
        type="button"
        :disabled="loading || !task?.awaiting_approval"
        @click="onApprove"
      >
        Approve
      </button>
      <button
        class="btn secondary"
        type="button"
        :disabled="loading || !task || ['succeeded', 'failed', 'cancelled'].includes(task.status)"
        @click="onCancel"
      >
        Cancel
      </button>
    </div>
    <p v-if="message" class="msg">{{ message }}</p>
    <div v-if="task" class="meta">
      <div>
        状态
        <StatusPill :status="task.status" />
      </div>
      <div>进度 {{ task.progress }}%</div>
      <div v-if="task.workspace_path" class="path">{{ task.workspace_path }}</div>
      <div v-if="task.error" class="err">{{ task.error }}</div>
    </div>
    <h3>SSE 事件</h3>
    <ul class="events">
      <li v-for="(line, idx) in eventLines" :key="idx">{{ line }}</li>
      <li v-if="!eventLines.length" class="muted">尚未收到事件</li>
    </ul>
  </section>
</template>

<style scoped>
.gen-panel {
  margin-top: 16px;
  display: grid;
  gap: 10px;
}

.gen-panel h2,
.gen-panel h3 {
  margin: 0;
  font-size: 14px;
}

.field {
  display: grid;
  gap: 6px;
  font-size: 12px;
  color: #94a3b8;
}

.field textarea {
  resize: vertical;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #0b172a;
  color: #e2e8f0;
  padding: 8px 10px;
  font: inherit;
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
  display: grid;
  gap: 6px;
  font-size: 13px;
}

.path {
  word-break: break-all;
  color: #94a3b8;
  font-size: 12px;
}

.err {
  color: #fca5a5;
}

.events {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
  max-height: 180px;
  overflow: auto;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.muted {
  color: #94a3b8;
}
</style>
