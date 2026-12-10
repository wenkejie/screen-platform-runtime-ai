<script setup lang="ts">
withDefaults(defineProps<{
  open: boolean;
  title: string;
  note: string;
  modelReply?: string;
  applied: boolean;
}>(), {
  modelReply: ""
});

const emit = defineEmits<{
  close: [];
  saveSnapshot: [];
  saveTemplate: [];
}>();

function onOverlayClick(event: MouseEvent): void {
  if (event.target === event.currentTarget) {
    emit("close");
  }
}
</script>

<template>
  <div
    v-if="open"
    class="overlay"
    role="dialog"
    aria-modal="true"
    aria-label="生成结果"
    @click="onOverlayClick"
  >
    <div class="dialog">
      <header>
        <strong>{{ title }}</strong>
        <button type="button" class="secondary" @click="emit('close')">关闭</button>
      </header>
      <p class="note">{{ note }}</p>
      <p class="status" :class="{ ok: applied, fail: !applied }">
        {{ applied ? "已应用到预览与配置面板" : "未应用模型结果，已保留/回退样例配置" }}
      </p>
      <p v-if="applied" class="hint">
        可保存到仓库快照（mock/screens）或共享到模版库（mock/templates），再用 git 提交长期留存。
      </p>
      <details v-if="modelReply !== ''" class="raw">
        <summary>DeepSeek 回调内容</summary>
        <pre>{{ modelReply }}</pre>
      </details>
      <div class="actions">
        <button v-if="applied" type="button" class="secondary" @click="emit('saveSnapshot')">保存到快照</button>
        <button v-if="applied" type="button" class="secondary" @click="emit('saveTemplate')">存为模版</button>
        <button type="button" @click="emit('close')">查看预览</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(2, 8, 18, 0.72);
}

.dialog {
  display: grid;
  gap: 12px;
  width: min(640px, 100%);
  max-height: min(80vh, 720px);
  overflow: auto;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  background: #0b1524;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.note,
.status,
.hint {
  margin: 0;
  line-height: 1.55;
  font-size: 14px;
}

.hint {
  color: #94a3b8;
  font-size: 13px;
}

.status.ok {
  color: #86efac;
}

.status.fail {
  color: #fca5a5;
}

.raw summary {
  cursor: pointer;
  color: #94a3b8;
  font-size: 13px;
}

.raw pre {
  margin: 8px 0 0;
  padding: 12px;
  border-radius: 10px;
  background: rgba(2, 8, 18, 0.72);
  color: #cbd5e1;
  font-size: 12px;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow: auto;
  max-height: 360px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
