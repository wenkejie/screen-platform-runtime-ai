<script setup lang="ts">
import EChartPanel from "../components/EChartPanel.vue";
import type { ModuleVisualizationChart } from "../mock/home";
import { wrapTableHeaderLabel } from "../utils/tableHeader";

export interface MetricCard {
  readonly title: string;
  readonly value: string;
  readonly desc?: string;
  readonly accent?: "cyan" | "green" | "blue" | "yellow";
}

export interface InfoTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface SectionBlock {
  readonly title: string;
  readonly icon: string;
  readonly chart?: ModuleVisualizationChart;
  readonly metrics?: readonly MetricCard[];
  readonly table?: InfoTable;
  readonly span?: 1 | 2;
}

const props = defineProps<{
  readonly eyebrow: string;
  readonly title: string;
  readonly tabs: readonly string[];
  readonly activeTab: string;
  readonly blocks: readonly SectionBlock[];
  readonly columns?: 1 | 2 | 3 | 4;
}>();

const emit = defineEmits<{
  readonly "tab-change": [tab: string];
}>();
</script>

<template>
  <section class="section-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="emit('tab-change', tab)"
      >
        {{ tab }}
      </button>
    </div>

    <!-- <div class="section-heading">
      <i class="section-heading-icon" aria-hidden="true"></i>
      <span>{{ eyebrow }}</span>
      <strong>{{ title }}</strong>
    </div> -->

    <div class="section-grid" :class="props.columns ? `columns-${props.columns}` : undefined">
      <article
        v-for="block in blocks"
        :key="block.title"
        class="section-card"
        :class="[
          { 'section-card-chart': block.chart },
          block.span === 2 ? 'section-card-full' : ''
        ]"
      >
        <header class="section-card-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          <strong>{{ block.title }}</strong>
        </header>

        <div v-if="block.chart" class="section-chart">
          <EChartPanel :chart="block.chart" />
        </div>

        <div v-else-if="block.table" class="section-table-wrap">
          <table class="section-table">
            <thead>
              <tr>
                <th
                  v-for="column in block.table.columns"
                  :key="column"
                  :title="column"
                >
                  {{ wrapTableHeaderLabel(column) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rowIndex) in block.table.rows" :key="rowIndex">
                <td v-for="(cell, cellIndex) in row" :key="`${rowIndex}-${cellIndex}`">
                  {{ cell }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-else
          class="section-metrics"
          :class="{ 'section-metrics-six': (block.metrics?.length ?? 0) >= 6 }"
        >
          <div
            v-for="metric in block.metrics ?? []"
            :key="metric.title"
            class="section-metric-card"
            :class="metric.accent ? `accent-${metric.accent}` : undefined"
          >
            <span>{{ metric.title }}</span>
            <strong>{{ metric.value }}</strong>
            <em v-if="metric.desc">{{ metric.desc }}</em>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
