<script setup lang="ts">
import { ref } from "vue";
import { ensureApiProjectId } from "../api/screens-client";
import {
  listProjectQaResults,
  runProjectQa,
  type QaHistoryItem,
  type QaRunResult
} from "../api/qa-client";
import StatusPill from "./StatusPill.vue";

const props = defineProps<{
  projectId: string;
  projectName?: string;
}>();

const loading = ref(false);
const message = ref("");
const latest = ref<QaRunResult | null>(null);
const history = ref<QaHistoryItem[]>([]);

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

async function refreshHistory(pid: string): Promise<void> {
  const result = await listProjectQaResults(pid);
  if (result.ok) {
    history.value = result.data;
  }
}

async function onRunQa(): Promise<void> {
  loading.value = true;
  message.value = "";
  latest.value = null;
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await runProjectQa(pid);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  latest.value = result.data;
  message.value = result.data.ok ? "QA 通过" : "QA 未通过（见报告）";
  await refreshHistory(pid);
}
</script>

<template>
  <section class="qa-panel">
    <h2>Visual QA（Phase 7）</h2>
    <p class="muted">对已生成 workspace 执行 install / build / Playwright 截图验收。</p>
    <button class="btn" type="button" :disabled="loading" @click="onRunQa">
      {{ loading ? "Running…" : "Run QA" }}
    </button>
    <p v-if="message" class="msg">{{ message }}</p>
    <div v-if="latest" class="meta">
      <div>
        结果
        <StatusPill :status="latest.ok ? 'succeeded' : 'failed'" />
      </div>
      <div v-if="latest.report.visual_score != null">
        visual_score {{ latest.report.visual_score }}
      </div>
      <div v-if="latest.screenshot_path" class="path">{{ latest.screenshot_path }}</div>
      <div v-if="latest.report.error" class="err">{{ latest.report.error }}</div>
    </div>
    <h3 v-if="history.length">历史</h3>
    <ul v-if="history.length" class="hist">
      <li v-for="item in history.slice(0, 5)" :key="item.id">
        <StatusPill :status="item.details['ok'] ? 'succeeded' : 'failed'" />
        <span>{{ item.created_at }}</span>
        <span v-if="item.score != null">score {{ item.score }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.qa-panel {
  margin-top: 16px;
  display: grid;
  gap: 10px;
}

.qa-panel h2,
.qa-panel h3 {
  margin: 0;
  font-size: 14px;
}

.muted {
  margin: 0;
  color: #94a3b8;
  font-size: 12px;
}

.btn {
  justify-self: start;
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

.hist {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
  font-size: 12px;
}

.hist li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
</style>
