<script setup lang="ts">
import { homeDashboardProxyEndpoint } from "../datasources/homeDashboard";
import {
  devHomeDashboardDataSource,
  setDevHomeDashboardDataSource,
  type HomeDashboardDataSource
} from "../datasources/homeDashboardDevSource";

const emit = defineEmits<{
  reload: [];
}>();

function switchDevDataSource(source: HomeDashboardDataSource): void {
  if (devHomeDashboardDataSource.value === source) {
    return;
  }

  setDevHomeDashboardDataSource(source);
  emit("reload");
}
</script>

<template>
  <div class="dev-data-source-float" aria-label="开发数据源切换">
    <div class="dev-data-source-header">
      <span class="dev-data-source-label">开发数据源</span>
    </div>
    <div class="dev-data-source-actions">
      <button
        type="button"
        class="dev-data-source-btn"
        :class="{ active: devHomeDashboardDataSource === 'mock' }"
        @click="switchDevDataSource('mock')"
      >
        Mock
      </button>
      <button
        type="button"
        class="dev-data-source-btn"
        :class="{ active: devHomeDashboardDataSource === 'api' }"
        @click="switchDevDataSource('api')"
      >
        真实接口
      </button>
    </div>
    <span class="dev-data-source-endpoint">{{ homeDashboardProxyEndpoint }}</span>
  </div>
</template>

<style scoped>
.dev-data-source-float {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 100;
  display: grid;
  gap: 8px;
  min-width: 168px;
  padding: 10px 12px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.94);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(10px);
}

.dev-data-source-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dev-data-source-label {
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.dev-data-source-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.dev-data-source-btn {
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 8px;
  padding: 6px 8px;
  background: transparent;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.dev-data-source-btn.active {
  border-color: rgba(56, 189, 248, 0.65);
  background: rgba(56, 189, 248, 0.18);
  color: #e0f2fe;
}

.dev-data-source-endpoint {
  color: #64748b;
  font-size: 10px;
  line-height: 1.4;
  word-break: break-all;
}
</style>
