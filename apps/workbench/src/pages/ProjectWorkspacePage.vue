<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import ExportPanel from "../components/ExportPanel.vue";
import GenerationTaskPanel from "../components/GenerationTaskPanel.vue";
import ModifyPanel from "../components/ModifyPanel.vue";
import QaIssuesPanel from "../components/QaIssuesPanel.vue";
import QaRunnerPanel from "../components/QaRunnerPanel.vue";
import SchemaPanel from "../components/SchemaPanel.vue";
import StatusPill from "../components/StatusPill.vue";
import TaskSteps from "../components/TaskSteps.vue";
import { useTasksStore } from "../stores/tasks";

const route = useRoute();
const tasks = useTasksStore();

const projectId = computed(() => String(route.params.id ?? ""));

async function load(): Promise<void> {
  if (projectId.value) {
    await tasks.loadWorkspace(projectId.value);
  }
}

onMounted(() => {
  void load();
});

watch(projectId, () => {
  void load();
});

onUnmounted(() => {
  tasks.clearWorkspace();
});
</script>

<template>
  <div class="workspace-page">
    <header class="ws-header">
      <div>
        <p class="muted">
          <RouterLink to="/projects">Projects</RouterLink>
          /
          {{ tasks.workspace?.project.name ?? projectId }}
        </p>
        <h1>{{ tasks.workspace?.project.name ?? "项目工作区" }}</h1>
      </div>
      <div class="ws-actions">
        <StatusPill
          v-if="tasks.workspace"
          :status="tasks.workspace.project.status"
        />
        <RouterLink class="btn secondary" to="/editor">打开编辑器</RouterLink>
      </div>
    </header>

    <p v-if="tasks.loading" class="muted">加载工作区…</p>
    <p v-else-if="!tasks.workspace" class="error">未找到项目或加载失败。</p>

    <div v-else class="ws-grid">
      <aside class="panel left">
        <h2>Agent 对话</h2>
        <ul class="chat">
          <li v-for="(hint, idx) in tasks.workspace.chatHints" :key="idx">
            {{ hint }}
          </li>
        </ul>
        <h2>任务步骤</h2>
        <p v-if="tasks.workspace.task" class="muted">
          {{ tasks.workspace.task.title }}
          ·
          <StatusPill :status="tasks.workspace.task.status" />
        </p>
        <TaskSteps
          v-if="tasks.workspace.task"
          :steps="tasks.workspace.task.steps"
        />
        <p v-else class="muted">暂无任务</p>
      </aside>

      <section class="panel center">
        <h2>预览 / 截图对比</h2>
        <div class="preview-stage">
          <div class="preview-frame">
            <p>
              {{ tasks.workspace.project.canvas.width }}
              ×
              {{ tasks.workspace.project.canvas.height }}
            </p>
            <p class="muted">
              Phase 2 预览占位。真实生成预览与对比在后续阶段接入。
            </p>
            <RouterLink class="btn" to="/editor">在编辑器中打开当前能力</RouterLink>
          </div>
        </div>
      </section>

      <aside class="panel right">
        <h2>页面结构（Mock）</h2>
        <ul class="plain">
          <li v-for="node in tasks.workspace.structure" :key="node">{{ node }}</li>
        </ul>
        <h2>组件（Mock）</h2>
        <ul class="plain">
          <li v-for="comp in tasks.workspace.components" :key="comp">{{ comp }}</li>
        </ul>
        <SchemaPanel
          :project-id="projectId"
          :project-name="tasks.workspace.project.name"
        />
        <GenerationTaskPanel
          :project-id="projectId"
          :project-name="tasks.workspace.project.name"
        />
        <QaRunnerPanel
          :project-id="projectId"
          :project-name="tasks.workspace.project.name"
        />
        <ModifyPanel
          :project-id="projectId"
          :project-name="tasks.workspace.project.name"
        />
        <ExportPanel
          :project-id="projectId"
          :project-name="tasks.workspace.project.name"
        />
      </aside>

      <section class="panel bottom">
        <div class="bottom-split">
          <div>
            <h2>执行日志</h2>
            <ul class="logs">
              <li v-for="log in tasks.workspace.logs" :key="log.id">
                <StatusPill :status="log.level" />
                <span>{{ log.message }}</span>
              </li>
            </ul>
          </div>
          <div>
            <h2>QA 结果</h2>
            <QaIssuesPanel :issues="tasks.workspace.qaIssues" />
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.workspace-page {
  display: grid;
  gap: 14px;
  height: calc(100vh - 96px);
  min-height: 0;
}

.ws-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.ws-header h1 {
  margin: 4px 0 0;
  font-size: 22px;
}

.ws-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.muted {
  margin: 0;
  color: #94a3b8;
  font-size: 13px;
}

.muted a,
.ws-header a {
  color: #7dd3fc;
  text-decoration: none;
}

.error {
  color: #fca5a5;
}

.btn {
  display: inline-flex;
  align-items: center;
  border-radius: 8px;
  padding: 8px 14px;
  background: #38bdf8;
  color: #041018;
  font-weight: 700;
  text-decoration: none;
}

.btn.secondary {
  background: transparent;
  color: #d7e6f5;
  border: 1px solid rgba(148, 163, 184, 0.35);
}

.ws-grid {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr) 260px;
  grid-template-rows: minmax(0, 1fr) 180px;
  gap: 12px;
  min-height: 0;
  flex: 1;
}

.panel {
  min-height: 0;
  overflow: auto;
  padding: 12px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
  background: rgba(12, 20, 36, 0.62);
}

.panel h2 {
  margin: 0 0 10px;
  font-size: 14px;
}

.left {
  grid-column: 1;
  grid-row: 1;
}

.center {
  grid-column: 2;
  grid-row: 1;
}

.right {
  grid-column: 3;
  grid-row: 1;
}

.bottom {
  grid-column: 1 / 4;
  grid-row: 2;
}

.chat,
.plain,
.logs {
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.chat li,
.plain li {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  font-size: 13px;
}

.preview-stage {
  height: calc(100% - 28px);
  display: grid;
  place-items: center;
}

.preview-frame {
  width: min(100%, 720px);
  aspect-ratio: 16 / 9;
  display: grid;
  place-content: center;
  gap: 10px;
  text-align: center;
  border: 1px dashed rgba(56, 189, 248, 0.45);
  border-radius: 12px;
  background:
    radial-gradient(circle at 30% 20%, rgba(56, 189, 248, 0.12), transparent 45%),
    #04122b;
}

.props {
  margin: 0;
  display: grid;
  gap: 8px;
}

.props div {
  display: grid;
  gap: 2px;
}

.props dt {
  color: #94a3b8;
  font-size: 12px;
}

.props dd {
  margin: 0;
  font-size: 13px;
}

.bottom-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.logs li {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 13px;
}

@media (max-width: 1100px) {
  .workspace-page {
    height: auto;
  }

  .ws-grid {
    grid-template-columns: 1fr;
    grid-template-rows: none;
  }

  .left,
  .center,
  .right,
  .bottom {
    grid-column: auto;
    grid-row: auto;
  }

  .bottom-split {
    grid-template-columns: 1fr;
  }
}
</style>
