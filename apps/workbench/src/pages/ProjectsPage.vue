<script setup lang="ts">
import { onMounted } from "vue";
import { RouterLink } from "vue-router";
import StatusPill from "../components/StatusPill.vue";
import { useProjectsStore } from "../stores/projects";

const projects = useProjectsStore();

onMounted(() => {
  void projects.fetchProjects();
});
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>Projects</h1>
        <p class="muted">搜索、查看状态并进入工作区</p>
      </div>
      <RouterLink class="btn" to="/projects/new">新建项目</RouterLink>
    </header>

    <label class="search">
      <span>搜索</span>
      <input v-model="projects.search" type="search" placeholder="按名称或描述过滤" >
    </label>

    <p v-if="projects.error" class="error">{{ projects.error }}</p>
    <p v-else-if="projects.loading" class="muted">加载中…</p>

    <table v-else class="table">
      <thead>
        <tr>
          <th>名称</th>
          <th>来源</th>
          <th>画布</th>
          <th>状态</th>
          <th>更新</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in projects.filtered" :key="item.id">
          <td>
            <RouterLink :to="`/projects/${item.id}`">{{ item.name }}</RouterLink>
            <div class="muted">{{ item.description }}</div>
          </td>
          <td>{{ item.sourceMode }}</td>
          <td>{{ item.canvas.width }}×{{ item.canvas.height }}</td>
          <td><StatusPill :status="item.status" /></td>
          <td>{{ item.updatedAt.slice(0, 10) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="!projects.loading && projects.filtered.length === 0" class="muted">无匹配项目</p>
  </div>
</template>

<style scoped>
.page {
  display: grid;
  gap: 16px;
  max-width: 1100px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.page-header h1 {
  margin: 0;
}

.muted {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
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
  height: fit-content;
}

.search {
  display: grid;
  gap: 6px;
  max-width: 360px;
  color: #94a3b8;
  font-size: 13px;
}

.search input {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.table th,
.table td {
  padding: 12px 10px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  text-align: left;
  vertical-align: top;
}

.table th {
  color: #94a3b8;
  font-weight: 600;
}

.table a {
  color: #e2e8f0;
  font-weight: 600;
  text-decoration: none;
}
</style>
