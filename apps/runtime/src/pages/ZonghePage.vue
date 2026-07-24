<script setup lang="ts">
import SectionPage from "./SectionPage.vue";
import { rightModules } from "../mock/home";

const comprehensiveModule = rightModules.find((module) => module.id === "comprehensive");
const charts = comprehensiveModule?.charts ?? [];
const staffChart = charts[0]!;
const enterpriseChart = charts[1]!;
const quarantineFieldChart = charts[2]!;
const pestChart = charts[3]!;

const blocks = [
  { title: "人员资质", icon: "▣", chart: staffChart, span: 2 },
  { title: "境内企业", icon: "▧", chart: enterpriseChart },
  { title: "隔离场", icon: "▨", chart: quarantineFieldChart },
  { title: "有害生物", icon: "▩", chart: pestChart },
  {
    title: "综合监管概览",
    icon: "▦",
    metrics: [
      { title: "持证人员", value: "1,000", desc: "按资质统计", accent: "cyan" },
      { title: "境内企业", value: "4,430", desc: "前五关区", accent: "green" },
      { title: "隔离场任务", value: "54", desc: "待下任务书", accent: "blue" },
      { title: "有害生物预警", value: "58", desc: "待处理", accent: "yellow" }
    ]
  }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="综合"
    title="综合资源与风险监管分屏"
    :tabs="['人员资质', '境内企业', '隔离场', '有害生物']"
    active-tab="人员资质"
    :blocks="blocks"
  />
</template>
