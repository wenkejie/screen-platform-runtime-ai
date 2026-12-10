<script setup lang="ts">
import type { TaskStep } from "../api/types";
import StatusPill from "./StatusPill.vue";

defineProps<{
  steps: TaskStep[];
}>();
</script>

<template>
  <ol class="steps">
    <li v-for="step in steps" :key="step.id" class="step">
      <span>{{ step.title }}</span>
      <StatusPill :status="step.status" />
    </li>
  </ol>
</template>

<style scoped>
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.step {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 8px;
  background: rgba(12, 20, 36, 0.7);
  font-size: 13px;
}
</style>
