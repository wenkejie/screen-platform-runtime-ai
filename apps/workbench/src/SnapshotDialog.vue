<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { LibraryItem } from "./mock-library-client";
import { suggestLibraryId } from "./mock-library-client";

const props = defineProps<{
  open: boolean;
  items: readonly LibraryItem[];
  currentName: string;
  currentId: string;
  busy: boolean;
}>();

const emit = defineEmits<{
  close: [];
  save: [payload: { id: string; name: string }];
  load: [id: string];
}>();

const draftId = ref("");
const draftName = ref("");
const mode = ref<"save" | "load">("save");

watch(
  () => props.open,
  (open) => {
    if (!open) {
      return;
    }
    draftName.value = props.currentName;
    draftId.value = suggestLibraryId(props.currentId || props.currentName);
    mode.value = "save";
  }
);

const canSave = computed(() => draftId.value.trim() !== "" && draftName.value.trim() !== "");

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
    aria-label="仓库快照"
    @click="onOverlayClick"
  >
    <div class="dialog">
      <header>
        <div>
          <strong>仓库快照</strong>
          <p>写入 mock/screens，可用 git 长期保存。本地草稿历史仍在「历史版本」。</p>
        </div>
        <button type="button" class="secondary" @click="emit('close')">关闭</button>
      </header>

      <div class="tabs">
        <button type="button" :class="{ active: mode === 'save' }" @click="mode = 'save'">保存当前</button>
        <button type="button" :class="{ active: mode === 'load' }" @click="mode = 'load'">从仓库加载</button>
      </div>

      <section v-if="mode === 'save'" class="form">
        <label>
          <span>名称</span>
          <input v-model="draftName" aria-label="快照名称">
        </label>
        <label>
          <span>id（文件名）</span>
          <input v-model="draftId" aria-label="快照 id">
        </label>
        <button
          type="button"
          :disabled="busy || !canSave"
          @click="emit('save', { id: draftId.trim(), name: draftName.trim() })"
        >
          {{ busy ? "保存中…" : "保存到 mock/screens" }}
        </button>
      </section>

      <section v-else class="list-wrap">
        <p v-if="items.length === 0" class="empty">还没有仓库快照。</p>
        <ul v-else class="list">
          <li v-for="item in items" :key="item.id">
            <div>
              <strong>{{ item.name }}</strong>
              <span>{{ item.id }} · {{ new Date(item.updatedAt).toLocaleString("zh-CN", { hour12: false }) }}</span>
            </div>
            <button type="button" class="secondary" :disabled="busy" @click="emit('load', item.id)">加载</button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 46;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(2, 8, 18, 0.72);
}

.dialog {
  display: grid;
  gap: 14px;
  width: min(560px, 100%);
  max-height: min(80vh, 720px);
  overflow: auto;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  background: #0b1524;
}

header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

header p,
.empty {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.5;
}

.tabs {
  display: flex;
  gap: 8px;
}

.tabs button.active {
  background: #38bdf8;
  color: #041018;
}

.form {
  display: grid;
  gap: 10px;
}

label {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: #94a3b8;
}

input {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  padding: 10px 12px;
  background: #0c1424;
  color: inherit;
  font: inherit;
}

.list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.list span {
  display: block;
  margin-top: 4px;
  color: #94a3b8;
  font-size: 12px;
}
</style>
