<script setup lang="ts">
import { computed, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { leftModules } from "../mock/home";

type TabKey = "初筛鉴定" | "疫情截获" | "除害处理";

const tabs = ["初筛鉴定", "疫情截获", "除害处理"] as const;
const activeTab = ref<TabKey>("初筛鉴定");

const entryModule = leftModules.find((module) => module.id === "entry");
const charts = entryModule?.charts ?? [];

const tabBlocks: Record<TabKey, readonly SectionBlock[]> = {
  "初筛鉴定": [
    {
      title: "初筛鉴定",
      icon: "⌕",
      chart: charts[0]!,
      span: 2
    },
    {
      title: "初筛鉴定概览",
      icon: "▦",
      metrics: [
        { title: "鉴定室数量", value: "286", desc: "直属关前五", accent: "cyan" },
        { title: "重点样本", value: "98", desc: "批次", accent: "green" },
        { title: "今日新增", value: "24", desc: "批次", accent: "blue" },
        { title: "异常复核", value: "18", desc: "待处理", accent: "yellow" }
      ]
    }
  ],
  "疫情截获": [
    {
      title: "疫情截获",
      icon: "!",
      chart: charts[1]!,
      span: 2
    },
    {
      title: "疫情截获概览",
      icon: "▦",
      metrics: [
        { title: "待下任务书", value: "106", desc: "批次", accent: "cyan" },
        { title: "水果类", value: "36", desc: "重点监管", accent: "green" },
        { title: "肉类", value: "28", desc: "重点监管", accent: "blue" },
        { title: "种苗", value: "18", desc: "重点监管", accent: "yellow" }
      ]
    }
  ],
  "除害处理": [
    {
      title: "除害处理",
      icon: "◇",
      chart: charts[2]!,
      span: 2
    },
    {
      title: "除害处理概览",
      icon: "▦",
      metrics: [
        { title: "待下任务书", value: "82", desc: "今日", accent: "cyan" },
        { title: "熏蒸", value: "12", desc: "任务", accent: "green" },
        { title: "辐照", value: "16", desc: "任务", accent: "blue" },
        { title: "检后处理", value: "14", desc: "任务", accent: "yellow" }
      ]
    }
  ]
};

const blocks = computed(() => tabBlocks[activeTab.value]);

function setActiveTab(tab: string) {
  activeTab.value = tab as TabKey;
}
</script>

<template>
  <SectionPage
    eyebrow="进境时"
    title="口岸查验与处置分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
