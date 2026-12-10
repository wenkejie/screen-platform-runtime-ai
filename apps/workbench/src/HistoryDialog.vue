<script setup lang="ts">
import { computed } from "vue";
import {
  historySourceLabel,
  type ScreenHistoryEntry
} from "./history-store";

const props = defineProps<{
  open: boolean;
  entries: readonly ScreenHistoryEntry[];
  currentConfigJson: string;
}>();

const emit = defineEmits<{
  close: [];
  restore: [id: string];
  clear: [];
}>();

const hasEntries = computed(() => props.entries.length > 0);

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("zh-CN", { hour12: false });
}

function isCurrent(entry: ScreenHistoryEntry): boolean {
  return entry.configJson === props.currentConfigJson;
}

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
    aria-label="历史版本"
    @click="onOverlayClick"
  >
    <div class="dialog">
      <header>
        <div>
          <strong>历史版本</strong>
          <p>保存在浏览器 localStorage，最多 20 条，刷新后仍可还原。</p>
        </div>
        <div class="header-actions">
          <button type="button" class="secondary" :disabled="!hasEntries" @click="emit('clear')">
            清空历史
          </button>
          <button type="button" class="secondary" @click="emit('close')">关闭</button>
        </div>
      </header>

      <p v-if="!hasEntries" class="empty">还没有历史版本。生成、编辑或导入成功后会自动记录。</p>
      <ul v-else class="list">
        <li v-for="entry in entries" :key="entry.id">
          <div class="meta">
            <strong>{{ entry.label }}</strong>
            <span>{{ historySourceLabel(entry.source) }} · {{ formatTime(entry.savedAt) }}</span>
            <em v-if="isCurrent(entry)">当前</em>
          </div>
          <button
            type="button"
            class="secondary"
            :disabled="isCurrent(entry)"
            @click="emit('restore', entry.id)"
          >
            还原
          </button>
        </li>
      </ul>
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
  align-items: flex-start;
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

.header-actions {
  display: flex;
  gap: 8px;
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
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(7, 13, 24, 0.88);
}

.meta {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.meta strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta span,
.meta em {
  color: #94a3b8;
  font-size: 12px;
  font-style: normal;
}

.meta em {
  color: #86efac;
}
</style>
