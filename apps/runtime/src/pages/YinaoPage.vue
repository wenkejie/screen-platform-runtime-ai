<script setup lang="ts">
import SectionPage, { type MetricCard } from "./SectionPage.vue";
import { rightModules } from "../mock/home";

const brainModule = rightModules.find((module) => module.id === "brain");
const modelPanel = brainModule?.panels?.[0];
const equipmentPanel = brainModule?.panels?.[1];
const modelAccents = ["cyan", "green", "blue", "yellow"] as const;
const equipmentAccents = ["blue", "cyan", "green", "yellow"] as const;

function createMetric(
  title: string,
  value: string,
  desc: string | undefined,
  accent: MetricCard["accent"]
): MetricCard {
  return {
    title,
    value,
    ...(desc ? { desc } : {}),
    ...(accent ? { accent } : {})
  };
}

const modelMetrics = (modelPanel?.items ?? []).map((item, index) =>
  createMetric(
    item.label,
    item.value,
    item.desc,
    modelAccents[index % modelAccents.length]!
  )
);

const equipmentMetrics = (equipmentPanel?.items ?? []).map((item, index) =>
  createMetric(
    item.label,
    item.value,
    item.desc,
    equipmentAccents[index % equipmentAccents.length]!
  )
);

const blocks = [
  {
    title: "智能模型运行",
    icon: "◈",
    metrics: modelMetrics,
    span: 2
  },
  {
    title: "智能装备覆盖",
    icon: "⌘",
    metrics: equipmentMetrics
  },
  {
    title: "模型调用排行",
    icon: "▤",
    table: {
      columns: ["模型名称", "覆盖业务", "今日调用", "状态"],
      rows: [
        ["动植物疫情识别", "进境时", "18,420", "运行中"],
        ["风险准入研判", "进境前", "12,860", "运行中"],
        ["证书智能审核", "出境", "9,680", "运行中"],
        ["有害生物预警", "综合", "7,520", "优化中"]
      ]
    }
  },
  {
    title: "能力服务概览",
    icon: "▦",
    metrics: [
      { title: "算法服务可用率", value: "99.92%", desc: "近 24 小时", accent: "green" },
      { title: "平均响应时长", value: "186ms", desc: "接口调用", accent: "cyan" },
      { title: "预警命中率", value: "87.6%", desc: "抽样验证", accent: "blue" },
      { title: "待训练任务", value: "14", desc: "个", accent: "yellow" }
    ]
  }
] as const;
</script>

<template>
  <SectionPage
    eyebrow="一脑"
    title="智能模型与装备分屏"
    :tabs="['智能模型', '智能装备']"
    active-tab="智能模型"
    :blocks="blocks"
  />
</template>
