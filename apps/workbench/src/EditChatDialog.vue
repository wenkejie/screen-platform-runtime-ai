<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { WidgetEditRole, WidgetEditRoleId } from "@screen-platform/screen-agent";

export type EditChatStatus = "success" | "failure" | "info";

/** 手动选角色，或 auto 按指令自动识别 */
export type EditRoleSelection = WidgetEditRoleId | "auto";

export interface EditChatMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly sourceLabel?: string;
  readonly changePreview?: string;
  readonly modelReply?: string;
  readonly canUndo?: boolean;
  readonly imageDataUrl?: string;
  /** 助手回复的成功/失败状态，用于完整反馈展示 */
  readonly status?: EditChatStatus;
}

export interface EditChatAttachment {
  readonly imageDataUrl: string;
  readonly label: string;
}

const props = withDefaults(defineProps<{
  open: boolean;
  selectedLabel: string;
  selectedReady: boolean;
  applying: boolean;
  canUndo: boolean;
  messages: readonly EditChatMessage[];
  draft: string;
  editRole: EditRoleSelection;
  editRoles: readonly WidgetEditRole[];
  title?: string;
  emptyHint?: string;
  placeholder?: string;
  attachment?: EditChatAttachment | null;
  rolePickerEnabled?: boolean;
}>(), {
  title: "模块编辑",
  emptyHint: "在预览中点选模块后，右侧输入指令。用户消息在右，DeepSeek/系统回复在左，并显示改动监视。",
  placeholder: "例如：改成折线图，并突出本月数据",
  attachment: null,
  rolePickerEnabled: true
});

const emit = defineEmits<{
  close: [];
  "update:draft": [value: string];
  "update:editRole": [value: EditRoleSelection];
  send: [];
  undo: [];
  "clear-attachment": [];
}>();

const selectedRoleMeta = computed(() => {
  if (props.editRole === "auto") {
    return { label: "自动识别", description: "根据修改意见自动选择编辑角色" };
  }
  const found = props.editRoles.find((role) => role.id === props.editRole);
  return found ?? { label: props.editRole, description: "" };
});

const listElement = ref<HTMLElement | null>(null);

watch(
  () => props.messages.length,
  async () => {
    await nextTick();
    const list = listElement.value;
    if (list !== null) {
      list.scrollTop = list.scrollHeight;
    }
  }
);

function onOverlayClick(event: MouseEvent): void {
  if (event.target === event.currentTarget) {
    emit("close");
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    emit("close");
    return;
  }
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    emit("send");
  }
}

function statusLabel(status: EditChatStatus): string {
  if (status === "success") {
    return "成功";
  }
  if (status === "failure") {
    return "失败";
  }
  return "提示";
}
</script>

<template>
  <div
    v-if="open"
    class="overlay"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
    @click="onOverlayClick"
    @keydown="onKeydown"
  >
    <div class="dialog">
      <header class="dialog-header">
        <div>
          <strong>{{ title }}</strong>
          <p>当前目标：{{ selectedLabel }}</p>
        </div>
        <div class="header-actions">
          <button type="button" class="secondary" :disabled="!canUndo || applying" @click="emit('undo')">
            撤回修改
          </button>
          <button type="button" class="secondary" @click="emit('close')">关闭</button>
        </div>
      </header>

      <div ref="listElement" class="messages" aria-live="polite">
        <p v-if="messages.length === 0" class="empty">
          {{ emptyHint }}
        </p>
        <article
          v-for="message in messages"
          :key="message.id"
          class="bubble"
          :class="message.role"
        >
          <header>
            <span>{{ message.role === "user" ? "你" : "助手" }}</span>
            <div class="meta">
              <span
                v-if="message.role === 'assistant' && message.status"
                class="status"
                :class="message.status"
              >{{ statusLabel(message.status) }}</span>
              <small v-if="message.sourceLabel">{{ message.sourceLabel }}</small>
            </div>
          </header>
          <p class="content">{{ message.content }}</p>
          <img
            v-if="message.imageDataUrl"
            class="shot"
            :src="message.imageDataUrl"
            alt="框选截图"
          >
          <details v-if="message.changePreview" class="raw" open>
            <summary>变更监视</summary>
            <pre class="preview">{{ message.changePreview }}</pre>
          </details>
          <details v-if="message.modelReply" class="raw" open>
            <summary>DeepSeek 原始回调</summary>
            <pre>{{ message.modelReply }}</pre>
          </details>
          <p v-else-if="message.role === 'assistant' && message.sourceLabel === 'DeepSeek'" class="missing-raw">
            本次未附带 DeepSeek 原始回调（请求失败或未返回正文）。
          </p>
        </article>
      </div>

      <footer class="composer">
        <div v-if="attachment" class="attachment">
          <img :src="attachment.imageDataUrl" alt="待发送框选截图">
          <div class="attachment-meta">
            <strong>已附带框选截图</strong>
            <p>{{ attachment.label }}</p>
            <button type="button" class="secondary" @click="emit('clear-attachment')">移除截图</button>
          </div>
        </div>
        <div v-if="rolePickerEnabled" class="role-picker">
          <div class="role-picker-head">
            <strong>修改角色</strong>
            <span>{{ selectedRoleMeta.label }}：{{ selectedRoleMeta.description }}</span>
          </div>
          <div class="role-chips" role="radiogroup" aria-label="选择修改角色">
            <button
              type="button"
              class="role-chip"
              :class="{ active: editRole === 'auto' }"
              role="radio"
              :aria-checked="editRole === 'auto'"
              :disabled="applying"
              title="根据修改意见自动选择编辑角色"
              @click="emit('update:editRole', 'auto')"
            >
              自动识别
            </button>
            <button
              v-for="role in editRoles"
              :key="role.id"
              type="button"
              class="role-chip"
              :class="{ active: editRole === role.id }"
              role="radio"
              :aria-checked="editRole === role.id"
              :disabled="applying"
              :title="role.description"
              @click="emit('update:editRole', role.id)"
            >
              {{ role.label }}
            </button>
          </div>
        </div>
        <textarea
          :value="draft"
          aria-label="模块指令"
          rows="3"
          :placeholder="placeholder"
          @input="emit('update:draft', ($event.target as HTMLTextAreaElement).value)"
        />
        <div class="composer-actions">
          <span class="hint">⌘/Ctrl + Enter 发送</span>
          <button
            type="button"
            :disabled="!selectedReady || applying || draft.trim() === ''"
            @click="emit('send')"
          >
            {{ applying ? "处理中…" : "发送" }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(2, 8, 18, 0.72);
}

.dialog {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: min(720px, 100%);
  height: min(720px, 100%);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  background: #0b1524;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.18);
}

.dialog-header p {
  margin: 6px 0 0;
  color: #94a3b8;
  font-size: 13px;
}

.header-actions {
  display: flex;
  gap: 8px;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 16px 18px;
  overflow: auto;
  background:
    radial-gradient(circle at top left, rgba(56, 189, 248, 0.08), transparent 40%),
    #07111f;
}

.empty {
  margin: auto;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
  max-width: 28em;
}

.bubble {
  display: grid;
  gap: 8px;
  width: min(92%, 520px);
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.bubble.user {
  margin-left: auto;
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.35);
}

.bubble.assistant {
  margin-right: auto;
  background: rgba(15, 23, 42, 0.92);
}

.bubble header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #7dd3fc;
}

.bubble header .meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bubble header small {
  color: #94a3b8;
}

.status {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.status.success {
  color: #052e1a;
  background: #34d399;
}

.status.failure {
  color: #450a0a;
  background: #fca5a5;
}

.status.info {
  color: #0c4a6e;
  background: #7dd3fc;
}

.missing-raw {
  margin: 0;
  color: #94a3b8;
  font-size: 12px;
}

.content {
  margin: 0;
  white-space: pre-wrap;
  line-height: 1.55;
  font-size: 14px;
}

.shot {
  display: block;
  max-width: 100%;
  max-height: 180px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  object-fit: contain;
  background: #020812;
}

.attachment {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  background: rgba(56, 189, 248, 0.08);
}

.attachment img {
  width: 120px;
  height: 72px;
  object-fit: contain;
  border-radius: 8px;
  background: #020812;
}

.attachment-meta {
  display: grid;
  gap: 4px;
}

.attachment-meta p {
  margin: 0;
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.4;
}

.attachment-meta .secondary {
  justify-self: start;
}

.preview,
.raw pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(2, 8, 18, 0.72);
  color: #cbd5e1;
  font-size: 12px;
  line-height: 1.45;
  overflow: auto;
  white-space: pre-wrap;
}

.raw summary {
  cursor: pointer;
  color: #94a3b8;
  font-size: 12px;
}

.composer {
  display: grid;
  gap: 10px;
  padding: 14px 18px 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
}

.role-picker {
  display: grid;
  gap: 8px;
}

.role-picker-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 12px;
  font-size: 12px;
}

.role-picker-head strong {
  color: #e2e8f0;
}

.role-picker-head span {
  color: #94a3b8;
  line-height: 1.4;
}

.role-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.role-chip {
  margin: 0;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.88);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.role-chip:hover:not(:disabled) {
  border-color: rgba(56, 189, 248, 0.55);
  color: #e0f2fe;
}

.role-chip.active {
  border-color: rgba(56, 189, 248, 0.75);
  background: rgba(56, 189, 248, 0.22);
  color: #ecfeff;
}

.role-chip:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.composer textarea {
  flex: none;
  min-height: 84px;
}

.composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hint {
  color: #64748b;
  font-size: 12px;
}
</style>
