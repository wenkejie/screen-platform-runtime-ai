<script setup lang="ts">
import { computed, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { rightModules } from "../mock/home";

type TabKey = "农产品" | "木质包装" | "伴侣动物" | "不合格";

const tabs = ["农产品", "木质包装", "伴侣动物", "不合格"] as const;
const activeTab = ref<TabKey>("农产品");

const exportModule = rightModules.find((module) => module.id === "export");
const charts = exportModule?.charts ?? [];

const tabBlocks: Record<TabKey, readonly SectionBlock[]> = {
  "农产品": [
    {
      title: "出口农产品",
      icon: "◌",
      chart: charts[0]!,
      span: 2
    },
    {
      title: "农产品概览",
      icon: "▦",
      metrics: [
        { title: "出境申报批次", value: "8,426", desc: "当月", accent: "cyan" },
        { title: "证书签发量", value: "6,318", desc: "当月", accent: "green" },
        { title: "重点品类", value: "4", desc: "水果、肉类、水产、植物", accent: "blue" },
        { title: "异常退运", value: "30", desc: "条", accent: "yellow" }
      ]
    }
  ],
  "木质包装": [
    {
      title: "木质包装企业",
      icon: "□",
      chart: charts[1]!,
      span: 2
    },
    {
      title: "木质包装概览",
      icon: "▦",
      metrics: [
        { title: "监管企业", value: "278", desc: "前五关区", accent: "cyan" },
        { title: "高频关区", value: "5", desc: "个", accent: "green" },
        { title: "重点企业", value: "86", desc: "上海", accent: "blue" },
        { title: "异常记录", value: "12", desc: "条", accent: "yellow" }
      ]
    }
  ],
  "伴侣动物": [
    {
      title: "伴侣动物任务",
      icon: "◇",
      chart: charts[2]!,
      span: 2
    },
    {
      title: "伴侣动物概览",
      icon: "▦",
      metrics: [
        { title: "犬类", value: "42", desc: "批次", accent: "cyan" },
        { title: "猫类", value: "30", desc: "批次", accent: "green" },
        { title: "鸟类", value: "18", desc: "批次", accent: "blue" },
        { title: "其他", value: "10", desc: "批次", accent: "yellow" }
      ]
    }
  ],
  "不合格": [
    {
      title: "不合格通报",
      icon: "!",
      chart: charts[3]!,
      span: 2
    },
    {
      title: "不合格概览",
      icon: "▦",
      metrics: [
        { title: "不合格", value: "36", desc: "记录数量", accent: "cyan" },
        { title: "退运", value: "30", desc: "记录数量", accent: "green" },
        { title: "处置完成", value: "58", desc: "条", accent: "blue" },
        { title: "待复核", value: "18", desc: "条", accent: "yellow" }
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
    eyebrow="出境"
    title="出口检疫与通报分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
