<script setup lang="ts">
import SectionPage from "./SectionPage.vue";
import { rightModules } from "../mock/home";

const exportModule = rightModules.find((module) => module.id === "export");
const charts = exportModule?.charts ?? [];
const productChart = charts[0]!;
const woodChart = charts[1]!;
const companionChart = charts[2]!;
const rejectedChart = charts[3]!;

const blocks = [
  { title: "出口农产品", icon: "◌", chart: productChart, span: 2 },
  { title: "木质包装企业", icon: "□", chart: woodChart },
  { title: "伴侣动物任务", icon: "◇", chart: companionChart },
  { title: "不合格通报", icon: "!", chart: rejectedChart },
  {
    title: "出境业务概览",
    icon: "▦",
    metrics: [
      { title: "出境申报批次", value: "8,426", desc: "当月", accent: "cyan" },
      { title: "证书签发量", value: "6,318", desc: "当月", accent: "green" },
      { title: "异常退运记录", value: "30", desc: "条", accent: "yellow" },
      { title: "木包监管企业", value: "278", desc: "前五关区", accent: "blue" }
    ]
  }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="出境"
    title="出口检疫与通报分屏"
    :tabs="['农产品', '木质包装', '伴侣动物', '不合格']"
    active-tab="农产品"
    :blocks="blocks"
  />
</template>
