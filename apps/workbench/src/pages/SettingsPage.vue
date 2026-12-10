<script setup lang="ts">
import { useSettingsStore } from "../stores/settings";

const settings = useSettingsStore();

function onSave(): void {
  settings.save();
}
</script>

<template>
  <div class="page">
    <header>
      <h1>Settings</h1>
      <p class="muted">模型与 Runner 占位配置；Phase 2 仅本地保存，不调用真实 Provider。</p>
    </header>

    <section class="panel">
      <h2>连接</h2>
      <dl class="kv">
        <div>
          <dt>API Base URL</dt>
          <dd><code>{{ settings.apiBaseUrl }}</code></dd>
        </div>
        <div>
          <dt>数据源</dt>
          <dd>
            <label class="check">
              <input v-model="settings.draft.useMockApi" type="checkbox" >
              使用 Mock API（当前阶段强制推荐开启）
            </label>
          </dd>
        </div>
      </dl>
    </section>

    <section class="panel">
      <h2>模型占位</h2>
      <div class="form-grid">
        <label>
          <span>Vision</span>
          <input v-model="settings.draft.visionModel" >
        </label>
        <label>
          <span>Text</span>
          <input v-model="settings.draft.textModel" >
        </label>
        <label>
          <span>Code</span>
          <input v-model="settings.draft.codeModel" >
        </label>
      </div>
    </section>

    <section class="panel">
      <h2>Runner 占位</h2>
      <div class="form-grid">
        <label>
          <span>Viewport 宽</span>
          <input v-model.number="settings.draft.runnerViewportWidth" type="number" min="800" >
        </label>
        <label>
          <span>Viewport 高</span>
          <input v-model.number="settings.draft.runnerViewportHeight" type="number" min="600" >
        </label>
      </div>
    </section>

    <div class="actions">
      <button type="button" @click="onSave">保存到本地</button>
      <button type="button" class="secondary" @click="settings.reset()">恢复默认</button>
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

h1,
h2 {
  margin: 0;
}

.muted {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
}

.panel {
  padding: 16px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
  background: rgba(12, 20, 36, 0.55);
  display: grid;
  gap: 12px;
}

.kv {
  margin: 0;
  display: grid;
  gap: 10px;
}

.kv dt {
  color: #94a3b8;
  font-size: 12px;
}

.kv dd {
  margin: 4px 0 0;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

label {
  display: grid;
  gap: 6px;
  color: #94a3b8;
  font-size: 13px;
}

input {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.actions {
  display: flex;
  gap: 8px;
}

code {
  color: #7dd3fc;
}
</style>
