<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import type { SourceMode } from "../api/types";
import { useProjectsStore } from "../stores/projects";

const router = useRouter();
const projects = useProjectsStore();
const submitting = ref(false);
const formError = ref("");

const form = reactive({
  name: "",
  description: "",
  sourceMode: "screenshot_and_text" as SourceMode,
  width: 1920,
  height: 1080
});

async function onSubmit(): Promise<void> {
  formError.value = "";
  if (form.name.trim() === "") {
    formError.value = "请填写项目名称";
    return;
  }
  submitting.value = true;
  try {
    const project = await projects.createProject({
      name: form.name,
      description: form.description,
      sourceMode: form.sourceMode,
      canvas: { width: form.width, height: form.height }
    });
    await router.push(`/projects/${project.id}`);
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "创建失败";
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="page">
    <header>
      <h1>Create Project</h1>
      <p class="muted">截图 / 文字 / 混合输入；本阶段仅写入 Mock 状态</p>
    </header>

    <form class="form" @submit.prevent="onSubmit">
      <label>
        <span>项目名称</span>
        <input v-model="form.name" required maxlength="80" placeholder="例如：智慧口岸运行监测" >
      </label>

      <label>
        <span>需求摘要</span>
        <textarea v-model="form.description" rows="4" placeholder="描述页面目标、模块与数据侧重点" />
      </label>

      <label>
        <span>来源模式</span>
        <select v-model="form.sourceMode">
          <option value="screenshot">截图</option>
          <option value="text">文字</option>
          <option value="screenshot_and_text">截图 + 文字</option>
        </select>
      </label>

      <div class="row">
        <label>
          <span>画布宽</span>
          <input v-model.number="form.width" type="number" min="800" max="3840" >
        </label>
        <label>
          <span>画布高</span>
          <input v-model.number="form.height" type="number" min="600" max="2160" >
        </label>
      </div>

      <p v-if="formError" class="error">{{ formError }}</p>

      <div class="actions">
        <button type="submit" :disabled="submitting">
          {{ submitting ? "创建中…" : "创建并进入工作区" }}
        </button>
        <button type="button" class="secondary" @click="router.push('/projects')">取消</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

h1 {
  margin: 0;
}

.muted {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
}

.form {
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
  background: rgba(12, 20, 36, 0.55);
}

label {
  display: grid;
  gap: 6px;
  color: #94a3b8;
  font-size: 13px;
}

input,
select,
textarea {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.actions {
  display: flex;
  gap: 8px;
}

.error {
  margin: 0;
  color: #fca5a5;
}
</style>
