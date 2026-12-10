<script setup lang="ts">
defineProps<{
  title: string;
  value: string;
}>();
</script>

<template>
  <div class="kpi-card">
    <div class="label">{{ title }}</div>
    <div class="value">{{ value }}</div>
  </div>
</template>

<style scoped>
.kpi-card {
  height: 100%;
  box-sizing: border-box;
  padding: 16px 20px;
  border: 1px solid var(--screen-border);
  border-radius: 4px;
  background: color-mix(in srgb, var(--screen-panel) 85%, transparent);
}

.label {
  color: var(--screen-text-secondary);
  font-size: 14px;
}

.value {
  margin-top: 12px;
  color: var(--screen-primary);
  font-size: 32px;
  font-weight: 700;
}
</style>
