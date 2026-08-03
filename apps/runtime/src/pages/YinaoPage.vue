<script setup lang="ts">
import { computed, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { rightModules } from "../mock/home";

type TabKey = "智能模型" | "智能装备";
type MetricAccent = NonNullable<NonNullable<SectionBlock["metrics"]>[number]["accent"]>;

const tabs = ["智能模型", "智能装备"] as const;
const activeTab = ref<TabKey>("智能模型");

const brainModule = rightModules.find((module) => module.id === "brain");
const modelPanel = brainModule?.panels?.[0];
const equipmentPanel = brainModule?.panels?.[1];

function createMetric(
  title: string,
  value: string,
  desc: string | undefined,
  accent: MetricAccent
): NonNullable<SectionBlock["metrics"]>[number] {
  return {
    title,
    value,
    ...(desc ? { desc } : {}),
    accent
  };
}

const tabBlocks: Record<TabKey, readonly SectionBlock[]> = {
  "智能模型": [
    {
      title: "智能模型运行",
      icon: "◈",
      metrics: (modelPanel?.items ?? []).map((item, index) =>
        createMetric(
          item.label,
          item.value,
          item.desc,
          (["cyan", "green", "blue", "yellow"] as const)[index % 4]!
        )
      ),
      span: 2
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
  ],
  "智能装备": [
    {
      title: "智能装备覆盖",
      icon: "⌘",
      metrics: (equipmentPanel?.items ?? []).map((item, index) =>
        createMetric(
          item.label,
          item.value,
          item.desc,
          (["blue", "cyan", "green", "yellow"] as const)[index % 4]!
        )
      ),
      span: 2
    },
    {
      title: "装备能力概览",
      icon: "▦",
      metrics: [
        { title: "自动抽采样", value: "72台/套", desc: "口岸 20", accent: "cyan" },
        { title: "识别类设备", value: "400台/套", desc: "口岸 30", accent: "green" },
        { title: "查验类设备", value: "16台/套", desc: "口岸 11", accent: "blue" },
        { title: "监测类设备", value: "100台/套", desc: "口岸 12", accent: "yellow" }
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
    eyebrow="一脑"
    title="智能模型与装备分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
