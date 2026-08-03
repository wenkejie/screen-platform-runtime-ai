<script setup lang="ts">
import { computed, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { rightModules } from "../mock/home";

type TabKey = "人员资质" | "境内企业" | "隔离场" | "有害生物";

const tabs = ["人员资质", "境内企业", "隔离场", "有害生物"] as const;
const activeTab = ref<TabKey>("人员资质");

const comprehensiveModule = rightModules.find((module) => module.id === "comprehensive");
const charts = comprehensiveModule?.charts ?? [];

const tabBlocks: Record<TabKey, readonly SectionBlock[]> = {
  "人员资质": [
    {
      title: "人员资质",
      icon: "▣",
      chart: charts[0]!,
      span: 2
    },
    {
      title: "资质概览",
      icon: "▦",
      metrics: [
        { title: "持证人员", value: "1,000", desc: "按资质统计", accent: "cyan" },
        { title: "现场查验岗", value: "320", desc: "重点岗位", accent: "green" },
        { title: "证书签证岗", value: "280", desc: "重点岗位", accent: "blue" },
        { title: "其他资质", value: "400", desc: "综合岗位", accent: "yellow" }
      ]
    }
  ],
  "境内企业": [
    {
      title: "境内企业",
      icon: "▧",
      chart: charts[1]!,
      span: 2
    },
    {
      title: "境内企业概览",
      icon: "▦",
      metrics: [
        { title: "企业总量", value: "4,430", desc: "前五关区", accent: "cyan" },
        { title: "上海", value: "1,200", desc: "企业数量", accent: "green" },
        { title: "深圳", value: "980", desc: "企业数量", accent: "blue" },
        { title: "广州", value: "860", desc: "企业数量", accent: "yellow" }
      ]
    }
  ],
  "隔离场": [
    {
      title: "隔离场",
      icon: "▨",
      chart: charts[2]!,
      span: 2
    },
    {
      title: "隔离场概览",
      icon: "▦",
      metrics: [
        { title: "待下任务书", value: "54", desc: "项", accent: "cyan" },
        { title: "完成率", value: "96.8%", desc: "当月", accent: "green" },
        { title: "运行场所", value: "18", desc: "个", accent: "blue" },
        { title: "异常记录", value: "6", desc: "条", accent: "yellow" }
      ]
    }
  ],
  "有害生物": [
    {
      title: "有害生物",
      icon: "▩",
      chart: charts[3]!,
      span: 2
    },
    {
      title: "有害生物概览",
      icon: "▦",
      metrics: [
        { title: "监测", value: "22", desc: "批次", accent: "cyan" },
        { title: "预警", value: "16", desc: "批次", accent: "green" },
        { title: "处置", value: "12", desc: "批次", accent: "blue" },
        { title: "复核", value: "8", desc: "批次", accent: "yellow" }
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
    eyebrow="综合"
    title="综合资源与风险监管分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
