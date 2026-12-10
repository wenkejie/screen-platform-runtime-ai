<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { ensureApiProjectId } from "../api/screens-client";
import {
  createCheckpoint,
  exportDownloadUrl,
  exportProject,
  listVersions,
  restoreVersion,
  type ExportResult,
  type ProjectVersion
} from "../api/export-client";

const props = defineProps<{
  projectId: string;
  projectName?: string;
}>();

const loading = ref(false);
const message = ref("");
const versions = ref<ProjectVersion[]>([]);
const lastExport = ref<ExportResult | null>(null);
const apiProjectId = ref("");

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

async function refresh(): Promise<void> {
  const pid = await resolveApiProject();
  if (!pid) {
    versions.value = [];
    return;
  }
  const result = await listVersions(pid);
  if (result.ok) {
    versions.value = result.data;
  }
}

async function onCheckpoint(): Promise<void> {
  loading.value = true;
  message.value = "";
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await createCheckpoint(pid, "workbench checkpoint");
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  message.value = `已创建 checkpoint v${result.data.version}`;
  await refresh();
}

async function onRestore(version: number): Promise<void> {
  loading.value = true;
  message.value = "";
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await restoreVersion(pid, version);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  message.value = `已恢复到 v${version}`;
}

async function onExport(): Promise<void> {
  loading.value = true;
  message.value = "";
  lastExport.value = null;
  const pid = await resolveApiProject();
  if (!pid) {
    loading.value = false;
    return;
  }
  const result = await exportProject(pid);
  loading.value = false;
  if (!result.ok) {
    message.value = result.message;
    return;
  }
  lastExport.value = result.data;
  message.value = `已导出 ${result.data.filename}（${result.data.size_bytes} bytes）`;
  await refresh();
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
  <section class="export-panel">
    <h2>导出 / 版本（Phase 9）</h2>
    <div class="actions">
      <button class="btn" type="button" :disabled="loading" @click="onCheckpoint">
        Checkpoint
      </button>
      <button class="btn" type="button" :disabled="loading" @click="onExport">
        Export ZIP
      </button>
      <button class="btn secondary" type="button" :disabled="loading" @click="refresh">
        Refresh
      </button>
    </div>
    <p v-if="message" class="msg">{{ message }}</p>
    <p v-if="lastExport && apiProjectId" class="msg">
      <a
        :href="exportDownloadUrl(apiProjectId, lastExport.filename)"
        target="_blank"
        rel="noreferrer"
      >
        下载 {{ lastExport.filename }}
      </a>
    </p>
    <h3>Versions</h3>
    <ul class="versions">
      <li v-for="v in versions" :key="v.id">
        <span>v{{ v.version }}</span>
        <span class="muted">{{ v.git_commit || "—" }}</span>
        <button
          class="btn secondary tiny"
          type="button"
          :disabled="loading"
          @click="onRestore(v.version)"
        >
          Restore
        </button>
      </li>
      <li v-if="!versions.length" class="muted">暂无版本</li>
    </ul>
  </section>
</template>

<style scoped>
.export-panel {
  margin-top: 16px;
  display: grid;
  gap: 10px;
}

.export-panel h2,
.export-panel h3 {
  margin: 0;
  font-size: 14px;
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

.btn.tiny {
  padding: 4px 8px;
  font-size: 12px;
}

.msg {
  margin: 0;
  font-size: 13px;
  color: #7dd3fc;
}

.msg a {
  color: #7dd3fc;
}

.versions {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
  font-size: 12px;
}

.versions li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.muted {
  color: #94a3b8;
}
</style>
