<script setup lang="ts">
import { computed, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { leftModules } from "../mock/home";

type TabKey = "粮食" | "进口农产品" | "种苗" | "隔离检疫";

const tabs = ["粮食", "进口农产品", "种苗", "隔离检疫"] as const;
const activeTab = ref<TabKey>("粮食");

const postEntryModule = leftModules.find((module) => module.id === "post-entry");
const charts = postEntryModule?.charts ?? [];

const tabBlocks: Record<TabKey, readonly SectionBlock[]> = {
  "粮食": [
    {
      title: "粮食重量趋势",
      icon: "▥",
      chart: charts[0]!,
      span: 2
    },
    {
      title: "粮食监管概览",
      icon: "▦",
      metrics: [
        { title: "监管批次", value: "4,286", desc: "当年累计", accent: "cyan" },
        { title: "库存重量", value: "1,280,000", desc: "千克", accent: "green" },
        { title: "今日入库", value: "320,000", desc: "千克", accent: "blue" },
        { title: "待复核", value: "43", desc: "项", accent: "yellow" }
      ]
    }
  ],
  "进口农产品": [
    {
      title: "进口农产品任务",
      icon: "▧",
      chart: charts[1]!,
      span: 2
    },
    {
      title: "进口农产品概览",
      icon: "▦",
      metrics: [
        { title: "任务总量", value: "428", desc: "待下任务书", accent: "cyan" },
        { title: "水果", value: "128", desc: "重点品类", accent: "green" },
        { title: "肉类", value: "96", desc: "重点品类", accent: "blue" },
        { title: "水产", value: "84", desc: "重点品类", accent: "yellow" }
      ]
    }
  ],
  "种苗": [
    {
      title: "种苗重量趋势",
      icon: "▨",
      chart: charts[2]!,
      span: 2
    },
    {
      title: "种苗监管概览",
      icon: "▦",
      metrics: [
        { title: "总批次", value: "268", desc: "当年累计", accent: "cyan" },
        { title: "当月重量", value: "324,000", desc: "千克", accent: "green" },
        { title: "种苗企业", value: "74", desc: "家", accent: "blue" },
        { title: "异常任务", value: "18", desc: "项", accent: "yellow" }
      ]
    }
  ],
  "隔离检疫": [
    {
      title: "隔离检疫任务",
      icon: "▩",
      chart: charts[3]!,
      span: 2
    },
    {
      title: "隔离检疫概览",
      icon: "▦",
      metrics: [
        { title: "待下任务书", value: "352", desc: "批次", accent: "cyan" },
        { title: "隔离场使用率", value: "72%", desc: "较上月 +4.6%", accent: "green" },
        { title: "异常闭环率", value: "96.8%", desc: "当月", accent: "blue" },
        { title: "待复核任务", value: "43", desc: "项", accent: "yellow" }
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
    eyebrow="进境后"
    title="后续监管与隔离检疫分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
