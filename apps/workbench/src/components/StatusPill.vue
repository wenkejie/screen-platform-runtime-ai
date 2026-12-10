<script setup lang="ts">
defineProps<{
  status: string;
}>();

const toneMap: Record<string, string> = {
  draft: "muted",
  pending: "muted",
  running: "warn",
  awaiting_approval: "warn",
  cancelled: "muted",
  ready: "ok",
  succeeded: "ok",
  done: "ok",
  failed: "bad",
  error: "bad",
  info: "muted",
  warn: "warn"
};
</script>

<template>
  <span class="pill" :class="toneMap[status] ?? 'muted'">{{ status }}</span>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 2px 10px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  color: #94a3b8;
  font-size: 12px;
  text-transform: lowercase;
}

.pill.ok {
  border-color: rgba(16, 185, 129, 0.55);
  color: #6ee7b7;
}

.pill.warn {
  border-color: rgba(245, 158, 11, 0.55);
  color: #fcd34d;
}

.pill.bad {
  border-color: rgba(248, 113, 113, 0.55);
  color: #fca5a5;
}

.pill.muted {
  border-color: rgba(148, 163, 184, 0.35);
  color: #94a3b8;
}
</style>
