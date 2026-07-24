<script setup lang="ts">
import SectionPage from "./SectionPage.vue";
import type { ModuleVisualizationChart } from "../mock/home";

const charts = [
  {
    title: "风险分析类型任务数量",
    subtitle: "按风险分析类型统计任务数量",
    mode: "bar",
    xLabel: "风险分析类型",
    yLabel: "任务数量",
    items: [
      { name: "疫情解禁", value: "12", percent: 100 },
      { name: "植物疫情", value: "8", percent: 67 },
      { name: "准入风险", value: "5", percent: 42 },
      { name: "出口风险", value: "5", percent: 42 }
    ]
  },
  {
    title: "境外企业国家前五",
    subtitle: "企业数量按中方注册号计数",
    mode: "stacked-bar",
    xLabel: "国家",
    yLabel: "企业数量",
    bands: ["农产品", "水产品", "畜禽产品", "种苗产品"],
    items: [
      {
        name: "美国",
        value: "139",
        percent: 100,
        segments: [
          { name: "农产品", value: 85 },
          { name: "水产品", value: 30 },
          { name: "畜禽产品", value: 10 },
          { name: "种苗产品", value: 14 }
        ]
      },
      {
        name: "巴西",
        value: "128",
        percent: 92,
        segments: [
          { name: "农产品", value: 112 },
          { name: "水产品", value: 0 },
          { name: "畜禽产品", value: 0 },
          { name: "种苗产品", value: 16 }
        ]
      },
      {
        name: "加拿大",
        value: "95",
        percent: 68,
        segments: [
          { name: "农产品", value: 60 },
          { name: "水产品", value: 27 },
          { name: "畜禽产品", value: 0 },
          { name: "种苗产品", value: 8 }
        ]
      },
      {
        name: "越南",
        value: "102",
        percent: 73,
        segments: [
          { name: "农产品", value: 58 },
          { name: "水产品", value: 32 },
          { name: "畜禽产品", value: 4 },
          { name: "种苗产品", value: 8 }
        ]
      },
      {
        name: "泰国",
        value: "102",
        percent: 73,
        segments: [
          { name: "农产品", value: 65 },
          { name: "水产品", value: 27 },
          { name: "畜禽产品", value: 0 },
          { name: "种苗产品", value: 10 }
        ]
      }
    ]
  },
  {
    title: "检疫审批签发趋势",
    subtitle: "最近 6 个月已签发数量",
    mode: "bar",
    xLabel: "月份",
    yLabel: "签发数量",
    items: [
      { name: "02月", value: "42", percent: 58 },
      { name: "03月", value: "56", percent: 77 },
      { name: "04月", value: "49", percent: 67 },
      { name: "05月", value: "67", percent: 92 },
      { name: "06月", value: "73", percent: 100 },
      { name: "07月", value: "63", percent: 86 }
    ]
  }
] as const satisfies readonly ModuleVisualizationChart[];

const blocks = [
  { title: "风险分析类型任务数量", icon: "📊", chart: charts[0], span: 2 },
  {
    title: "风险分析详情",
    icon: "📋",
    metrics: [
      { title: "疫情解禁风险分析", value: "12", desc: "任务数量", accent: "cyan" },
      { title: "植物疫情风险分析", value: "8", desc: "任务数量", accent: "green" },
      { title: "农产品准入风险分析", value: "5", desc: "任务数量", accent: "blue" },
      { title: "农产品出口风险分析", value: "5", desc: "任务数量", accent: "yellow" }
    ]
  },
  { title: "境外企业国家前五", icon: "🌍", chart: charts[1] },
  { title: "检疫审批签发趋势", icon: "📝", chart: charts[2] }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="进境前"
    title="风险评估与准入监管分屏"
    :tabs="['风险评估和准入', '境外企业', '境外预检', '检疫审批']"
    active-tab="风险评估和准入"
    :blocks="blocks"
  />
</template>
