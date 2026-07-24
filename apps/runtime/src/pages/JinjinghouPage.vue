<script setup lang="ts">
import SectionPage from "./SectionPage.vue";
import { leftModules } from "../mock/home";

const postEntryModule = leftModules.find((module) => module.id === "post-entry");
const charts = postEntryModule?.charts ?? [];
const grainChart = charts[0]!;
const agriChart = charts[1]!;
const seedChart = charts[2]!;
const quarantineChart = charts[3]!;

const blocks = [
  { title: "粮食重量趋势", icon: "▥", chart: grainChart, span: 2 },
  { title: "进口农产品任务", icon: "▧", chart: agriChart },
  { title: "种苗重量趋势", icon: "▨", chart: seedChart },
  { title: "隔离检疫任务", icon: "▩", chart: quarantineChart },
  {
    title: "进境后监管概览",
    icon: "▦",
    metrics: [
      { title: "监管批次", value: "4,286", desc: "当年累计", accent: "cyan" },
      { title: "隔离场使用率", value: "72%", desc: "较上月 +4.6%", accent: "green" },
      { title: "异常闭环率", value: "96.8%", desc: "当月", accent: "blue" },
      { title: "待复核任务", value: "43", desc: "项", accent: "yellow" }
    ]
  }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="进境后"
    title="后续监管与隔离检疫分屏"
    :tabs="['粮食', '进口农产品', '种苗', '隔离检疫']"
    active-tab="粮食"
    :blocks="blocks"
  />
</template>
