<script setup lang="ts">
import SectionPage from "./SectionPage.vue";
import { leftModules } from "../mock/home";

const entryModule = leftModules.find((module) => module.id === "entry");
const charts = entryModule?.charts ?? [];
const riskChart = charts[0]!;
const interceptChart = charts[1]!;
const controlChart = charts[2]!;

const blocks = [
  { title: "初筛鉴定", icon: "⌕", chart: riskChart, span: 2 },
  { title: "疫情截获", icon: "!", chart: interceptChart },
  { title: "除害处理", icon: "◇", chart: controlChart },
  {
    title: "口岸处置概览",
    icon: "▦",
    metrics: [
      { title: "待鉴定样本", value: "286", desc: "批次", accent: "cyan" },
      { title: "截获处置任务", value: "106", desc: "待下任务书", accent: "yellow" },
      { title: "除害处理完成", value: "82", desc: "今日", accent: "green" },
      { title: "异常复核", value: "18", desc: "待处理", accent: "blue" }
    ]
  }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="进境时"
    title="口岸查验与处置分屏"
    :tabs="['初筛鉴定', '疫情截获', '除害处理']"
    active-tab="初筛鉴定"
    :blocks="blocks"
  />
</template>
