<script setup lang="ts">
import { computed } from "vue";
import type { TableWidgetConfig } from "@screen-platform/protocol";
import { readRecordRows } from "@screen-platform/shared";

const props = defineProps<{
  widget: TableWidgetConfig;
  sourceData: unknown;
  tokens?: Readonly<Record<string, string>>;
}>();

const rows = computed(() => {
  const records = readRecordRows(props.sourceData);
  if (records === undefined) {
    return { ok: false as const, message: "表格数据必须是对象数组" };
  }
  if (records.length === 0) {
    return { ok: false as const, message: "表格数据为空" };
  }
  return { ok: true as const, records };
});

const panelImage = computed(
  () => props.tokens?.["image.panel.table"] ?? props.tokens?.["image.panel.frame"] ?? props.tokens?.["image.panel"]
);

const useCssFrame = computed(() => panelImage.value === undefined || panelImage.value === "");

const panelStyle = computed(() => {
  const image = panelImage.value;
  if (image === undefined || image === "") {
    return {};
  }
  return {
    backgroundImage: `url(${image})`,
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
    backgroundColor: "transparent",
    border: "none",
    borderRadius: "0"
  };
});

function formatCell(row: Record<string, unknown>, field: string): string {
  const value = row[field];
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}
</script>

<template>
  <section class="panel" :class="{ 'sp-panel': useCssFrame }" :style="panelStyle">
    <p v-if="!rows.ok" class="state">{{ rows.message }}</p>
    <div v-else class="table-wrap" :class="{ 'with-slice-pad': !useCssFrame }">
      <table>
        <thead>
          <tr>
            <th v-for="column in widget.props.columns" :key="column.field" :title="column.title">
              {{ column.title }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, index) in rows.records"
            :key="index"
            :class="index % 2 === 0 ? 'odd' : 'even'"
          >
            <td
              v-for="column in widget.props.columns"
              :key="column.field"
              :title="formatCell(row, column.field)"
            >
              {{ formatCell(row, column.field) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style src="../panel-frame.css"></style>
<style scoped>
.panel {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.panel:not(.sp-panel) {
  border: none;
  background: transparent;
}

.table-wrap {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: auto;
  padding: 10px 12px 12px;
}

.table-wrap.with-slice-pad {
  /* 空框切图预留标题区，避免盖住装饰条 */
  padding: 48px 18px 14px;
}

table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  color: #cbd5e1;
  font-size: clamp(11px, 0.72vw, 14px);
}

th,
td {
  padding: 8px 10px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border-bottom: 1px solid rgba(56, 189, 248, 0.16);
}

th {
  color: #38bdf8;
  font-weight: 800;
  background: rgba(9, 62, 121, 0.55);
}

tr.odd td {
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.28);
}

tr.even td {
  color: #cbd5e1;
  background: transparent;
}

.state {
  margin: 16px;
  color: #fca5a5;
  font-size: 13px;
}
</style>
