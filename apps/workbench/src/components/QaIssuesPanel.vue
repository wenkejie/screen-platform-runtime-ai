<script setup lang="ts">
import type { QaIssue } from "../api/types";
import StatusPill from "./StatusPill.vue";

defineProps<{
  issues: QaIssue[];
}>();
</script>

<template>
  <ul class="qa-list">
    <li v-for="issue in issues" :key="issue.id">
      <StatusPill :status="issue.severity" />
      <span>{{ issue.message }}</span>
    </li>
  </ul>
</template>

<style scoped>
.qa-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.qa-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 8px;
  font-size: 13px;
  color: #cbd5e1;
}
</style>
