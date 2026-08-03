<script setup lang="ts">
import { computed, ref } from "vue";
import EChartPanel from "../components/EChartPanel.vue";

type TabKey = "风险评估和准入" | "境外企业" | "境外预检" | "检疫审批";
type EnterpriseView = "国家" | "产品种类";

const tabs = ["风险评估和准入", "境外企业", "境外预检", "检疫审批"] as const;
const activeTab = ref<TabKey>("风险评估和准入");
const enterpriseView = ref<EnterpriseView>("国家");

const riskChart = {
  title: "风险分析类型任务数量",
  subtitle: "按风险分析类型统计任务数量",
  mode: "bar" as const,
  xLabel: "风险分析类型",
  yLabel: "任务数量",
  items: [
    { name: "疫情解禁风险分析", value: "12", percent: 100 },
    { name: "植物疫情风险分析", value: "8", percent: 67 },
    { name: "农产品准入风险分析", value: "5", percent: 42 },
    { name: "农产品出口风险分析", value: "5", percent: 42 }
  ]
};

const riskDetailCards = [
  { title: "疫情解禁风险分析", value: "12", desc: "新增任务数量", accent: "cyan" },
  { title: "植物疫情风险分析", value: "8", desc: "新增任务数量", accent: "green" },
  { title: "农产品准入风险分析", value: "5", desc: "新增任务数量", accent: "blue" },
  { title: "农产品出口风险分析", value: "5", desc: "新增任务数量", accent: "yellow" }
] as const;

const enterpriseTableColumns = [
  "国家",
  "农产品",
  "水产品",
  "畜禽产品",
  "林产品",
  "矿产品",
  "化工产品",
  "机械产品",
  "其他产品"
] as const;

const enterpriseRows = [
  ["美国", "85", "30", "10", "15", "8", "20", "35", "12"],
  ["加拿大", "60", "27", "0", "22", "15", "10", "20", "8"],
  ["澳大利亚", "45", "0", "20", "18", "25", "5", "15", "6"],
  ["新西兰", "30", "15", "0", "10", "3", "2", "8", "4"],
  ["巴西", "112", "0", "0", "30", "12", "8", "15", "10"],
  ["阿根廷", "78", "0", "0", "25", "8", "5", "12", "6"],
  ["智利", "40", "16", "0", "18", "20", "6", "10", "5"],
  ["泰国", "65", "27", "0", "12", "5", "15", "25", "10"]
] as const;

const enterpriseChartItems = {
  国家: [
    { name: "2025-08", value: "684", percent: 82 },
    { name: "2025-09", value: "679", percent: 81 },
    { name: "2025-10", value: "681", percent: 82 },
    { name: "2025-11", value: "679", percent: 81 },
    { name: "2025-12", value: "682", percent: 82 },
    { name: "2026-01", value: "683", percent: 82 },
    { name: "2026-02", value: "680", percent: 81 },
    { name: "2026-03", value: "679", percent: 81 },
    { name: "2026-04", value: "682", percent: 82 },
    { name: "2026-05", value: "681", percent: 82 },
    { name: "2026-06", value: "684", percent: 82 },
    { name: "2026-07", value: "678", percent: 81 }
  ],
  产品种类: [
    { name: "农产品", value: "85", percent: 100 },
    { name: "水产品", value: "30", percent: 35 },
    { name: "畜禽产品", value: "10", percent: 12 },
    { name: "林产品", value: "15", percent: 18 },
    { name: "矿产品", value: "8", percent: 9 },
    { name: "化工产品", value: "20", percent: 24 },
    { name: "机械产品", value: "35", percent: 41 },
    { name: "其他产品", value: "12", percent: 14 }
  ]
} as const;

const enterpriseChart = computed(() => ({
  title: "境外企业数量趋势分析",
  subtitle: enterpriseView.value === "国家" ? "数据维度：国家" : "数据维度：产品种类",
  mode: "bar-line" as const,
  xLabel: enterpriseView.value,
  yLabel: "所有国家的总量",
  items: enterpriseChartItems[enterpriseView.value]
}));

const preInspectionChart = {
  title: "境外预检：567",
  subtitle: "待下任务书",
  mode: "bar" as const,
  xLabel: "月份",
  yLabel: "待下任务书",
  items: [
    { name: "1月", value: "100", percent: 29 },
    { name: "2月", value: "150", percent: 43 },
    { name: "3月", value: "200", percent: 57 },
    { name: "4月", value: "250", percent: 71 },
    { name: "5月", value: "300", percent: 86 },
    { name: "6月", value: "350", percent: 100 }
  ]
};

const quarantineApprovalLeftChart = {
  title: "许可证各受理海关（前10）分布情况",
  subtitle: "",
  mode: "pie" as const,
  xLabel: "受理海关",
  yLabel: "数量",
  items: [
    { name: "上海海关", value: "85", percent: 100 },
    { name: "深圳海关", value: "70", percent: 82 },
    { name: "广州海关", value: "62", percent: 73 },
    { name: "青岛海关", value: "55", percent: 65 },
    { name: "宁波海关", value: "48", percent: 56 },
    { name: "天津海关", value: "42", percent: 49 },
    { name: "大连海关", value: "36", percent: 42 },
    { name: "厦门海关", value: "30", percent: 35 },
    { name: "拱北海关", value: "26", percent: 31 },
    { name: "黄埔海关", value: "20", percent: 24 }
  ]
};

const quarantineApprovalRightChart = {
  title: "许可证各业务类别分布情况",
  subtitle: "",
  mode: "pie" as const,
  xLabel: "业务类别",
  yLabel: "数量",
  items: [
    { name: "陆生动物", value: "36", percent: 36 },
    { name: "水生动物", value: "28", percent: 28 },
    { name: "非食用动物", value: "22", percent: 22 },
    { name: "动物遗传物质", value: "14", percent: 14 }
  ]
};

function setActiveTab(tab: string) {
  activeTab.value = tab as TabKey;
}

function setEnterpriseView(view: EnterpriseView) {
  enterpriseView.value = view;
}
</script>

<template>
  <section v-if="activeTab === '风险评估和准入'" class="section-screen pre-entry-risk-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <div class="section-heading">
      <span class="section-heading-icon">▥</span>
      <span>进境前</span>
      <strong>风险评估与准入监管分屏</strong>
    </div>

    <article class="section-card pre-entry-risk-chart-card">
      <header class="section-card-title">
        <span>📊</span>
        <strong>风险分析类型任务数量</strong>
      </header>
      <div class="pre-entry-risk-chart">
        <EChartPanel :chart="riskChart" />
      </div>
    </article>

    <article class="section-card pre-entry-risk-detail-card">
      <header class="section-card-title">
        <span>📋</span>
        <strong>风险分析详情</strong>
      </header>
      <div class="pre-entry-risk-grid">
        <div
          v-for="item in riskDetailCards"
          :key="item.title"
          class="section-metric-card pre-entry-risk-metric"
          :class="`accent-${item.accent}`"
        >
          <span>{{ item.title }}</span>
          <strong>{{ item.value }}</strong>
          <em>{{ item.desc }}</em>
        </div>
      </div>
    </article>
  </section>

  <section v-else-if="activeTab === '境外企业'" class="section-screen pre-entry-enterprise-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <div class="section-heading">
      <span class="section-heading-icon">▥</span>
      <span>进境前</span>
      <strong>境外企业监管分屏</strong>
    </div>

    <div class="pre-entry-enterprise-layout">
      <article class="section-card pre-entry-enterprise-table-card">
        <header class="section-card-title">
          <span>📋</span>
          <strong>境外企业详细数据</strong>
        </header>
        <div class="pre-entry-table-scroll">
          <table class="pre-entry-enterprise-table">
            <thead>
              <tr>
                <th v-for="column in enterpriseTableColumns" :key="column">{{ column }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in enterpriseRows" :key="row[0]">
                <td v-for="cell in row" :key="`${row[0]}-${cell}`">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <article class="section-card pre-entry-enterprise-chart-card">
        <header class="section-card-title">
          <span>📊</span>
          <strong>境外企业数量趋势分析</strong>
        </header>
        <div class="pre-entry-trend-body">
          <div class="pre-entry-enterprise-switch">
            <span class="pre-entry-enterprise-label">数据维度</span>
            <button
              type="button"
              class="section-tab"
              :class="{ active: enterpriseView === '国家' }"
              @click="setEnterpriseView('国家')"
            >
              国家
            </button>
            <button
              type="button"
              class="section-tab"
              :class="{ active: enterpriseView === '产品种类' }"
              @click="setEnterpriseView('产品种类')"
            >
              产品种类
            </button>
          </div>
          <div class="pre-entry-trend-chart">
            <EChartPanel :chart="enterpriseChart" />
          </div>
        </div>
      </article>
    </div>
  </section>

  <section v-else-if="activeTab === '境外预检'" class="section-screen pre-entry-compact-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <div class="section-heading">
      <span class="section-heading-icon">▥</span>
      <span>进境前</span>
      <strong>境外预检分屏</strong>
    </div>

    <article class="section-card pre-entry-single-chart-card">
      <header class="section-card-title">
        <span>📊</span>
        <strong>境外预检：567</strong>
      </header>
      <div class="pre-entry-single-chart-body">
        <EChartPanel :chart="preInspectionChart" />
      </div>
    </article>
  </section>

  <section v-else class="section-screen pre-entry-compact-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <div class="section-heading">
      <span class="section-heading-icon">▥</span>
      <span>进境前</span>
      <strong>检疫审批分屏</strong>
    </div>

    <div class="pre-entry-quarantine-grid">
      <article class="section-card pre-entry-pie-card">
        <header class="section-card-title">
          <span>📊</span>
          <strong>许可证各受理海关（前10）分布情况</strong>
        </header>
        <div class="pre-entry-pie-body">
          <EChartPanel :chart="quarantineApprovalLeftChart" />
        </div>
      </article>

      <article class="section-card pre-entry-pie-card">
        <header class="section-card-title">
          <span>📊</span>
          <strong>许可证各业务类别分布情况</strong>
        </header>
        <div class="pre-entry-pie-body">
          <EChartPanel :chart="quarantineApprovalRightChart" />
        </div>
      </article>
    </div>
  </section>
</template>
