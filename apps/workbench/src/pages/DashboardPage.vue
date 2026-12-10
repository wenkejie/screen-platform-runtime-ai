<script setup lang="ts">
import { onMounted } from "vue";
import { RouterLink } from "vue-router";
import StatusPill from "../components/StatusPill.vue";
import { useProjectsStore } from "../stores/projects";
import { useTasksStore } from "../stores/tasks";

const projects = useProjectsStore();
const tasks = useTasksStore();

onMounted(async () => {
  await Promise.all([projects.fetchProjects(), tasks.fetchRecentTasks()]);
});
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p class="muted">项目概览与最近 Agent 任务（Mock）</p>
      </div>
      <RouterLink class="btn" to="/projects/new">新建项目</RouterLink>
    </header>

    <section class="stat-grid">
      <article class="stat-card">
        <span class="muted">项目总数</span>
        <strong>{{ projects.stats.total }}</strong>
      </article>
      <article class="stat-card">
        <span class="muted">进行中</span>
        <strong>{{ projects.stats.running }}</strong>
      </article>
      <article class="stat-card">
        <span class="muted">已就绪</span>
        <strong>{{ projects.stats.ready }}</strong>
      </article>
      <article class="stat-card">
        <span class="muted">草稿</span>
        <strong>{{ projects.stats.draft }}</strong>
      </article>
    </section>

    <div class="split">
      <section class="panel">
        <div class="panel-head">
          <h2>最近项目</h2>
          <RouterLink to="/projects">全部</RouterLink>
        </div>
        <p v-if="projects.loading" class="muted">加载中…</p>
        <ul v-else class="list">
          <li v-for="item in projects.items.slice(0, 5)" :key="item.id">
            <div>
              <RouterLink :to="`/projects/${item.id}`">{{ item.name }}</RouterLink>
              <p class="muted">{{ item.description }}</p>
            </div>
            <StatusPill :status="item.status" />
          </li>
        </ul>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>最近任务</h2>
        </div>
        <p v-if="tasks.loading" class="muted">加载中…</p>
        <ul v-else class="list">
          <li v-for="task in tasks.recent.slice(0, 5)" :key="task.id">
            <div>
              <RouterLink :to="`/projects/${task.projectId}`">{{ task.title }}</RouterLink>
              <p class="muted">{{ task.updatedAt }}</p>
            </div>
            <StatusPill :status="task.status" />
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: grid;
  gap: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.page-header h1,
.panel h2 {
  margin: 0;
}

.muted {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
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

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.stat-card {
  display: grid;
  gap: 8px;
  padding: 16px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
  background: rgba(12, 20, 36, 0.72);
}

.stat-card strong {
  font-size: 28px;
  color: #e2e8f0;
}

.split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.panel {
  padding: 16px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
  background: rgba(12, 20, 36, 0.55);
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.panel-head a {
  color: #7dd3fc;
  font-size: 13px;
  text-decoration: none;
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
  gap: 12px;
  padding: 10px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 8px;
}

.list a {
  color: #e2e8f0;
  text-decoration: none;
  font-weight: 600;
}

@media (max-width: 900px) {
  .stat-grid,
  .split {
    grid-template-columns: 1fr;
  }
}
</style>
