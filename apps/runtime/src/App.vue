<script setup lang="ts">
import { computed, ref } from "vue";
import ChujingPage from "./pages/ChujingPage.vue";
import HomePage from "./pages/HomePage.vue";
import JinjinghouPage from "./pages/JinjinghouPage.vue";
import JinjingqianPage from "./pages/JinjingqianPage.vue";
import JinjingshiPage from "./pages/JinjingshiPage.vue";
import YikuPage from "./pages/YikuPage.vue";
import YinaoPage from "./pages/YinaoPage.vue";
import ZonghePage from "./pages/ZonghePage.vue";
import { navItems } from "./mock/home";

const timeRangeOptions = [
  { label: "2026-01-01 至 2026-03-05", value: "q1", multiplier: 1 },
  { label: "2026-03-06 至 2026-05-31", value: "q2", multiplier: 1.14 },
  { label: "2026-06-01 至 2026-07-16", value: "q3", multiplier: 0.88 }
] as const;

const regionOptions = [
  { label: "总署", value: "all", multiplier: 1 },
  { label: "上海海关", value: "shanghai", multiplier: 0.42 },
  { label: "深圳海关", value: "shenzhen", multiplier: 0.36 },
  { label: "广州海关", value: "guangzhou", multiplier: 0.31 }
] as const;

type NavKey = (typeof navItems)[number]["key"];

const selectedTimeRange = ref(timeRangeOptions[0].value);
const selectedRegion = ref(regionOptions[0].value);
const activeView = ref<NavKey>("home");
const selectedNav = ref<NavKey>("home");
const homeRefreshKey = ref(0);
const pageRenderKey = ref(0);
const leftNavItems = navItems.slice(0, 4);
const rightNavItems = navItems.slice(4);

const queryMultiplier = computed(() => {
  const time = timeRangeOptions.find((item) => item.value === selectedTimeRange.value);
  const region = regionOptions.find((item) => item.value === selectedRegion.value);
  return (time?.multiplier ?? 1) * (region?.multiplier ?? 1);
});

const selectedRegionLabel = computed(
  () => regionOptions.find((item) => item.value === selectedRegion.value)?.label ?? "总署"
);

function openView(view: NavKey) {
  activeView.value = view;
  selectedNav.value = view;
  pageRenderKey.value += 1;
  if (view === "home") {
    homeRefreshKey.value += 1;
  }
}
</script>

<template>
  <main class="screen-wrapper">
    <section class="screen">
      <header class="dashboard-header">
        <div class="dashboard-header-top">
          <nav class="screen-nav screen-nav-left" aria-label="顶部菜单左侧">
            <button
              v-for="item in leftNavItems"
              :key="item.key"
              type="button"
              class="screen-nav-item"
              :class="{ active: selectedNav === item.key }"
              @click="openView(item.key)"
            >
              {{ item.label }}
            </button>
          </nav>

          <h1 class="screen-title">
            <span class="screen-title-label">
              <span class="screen-title-brand">智慧动植检业务模块运行总览</span>
            </span>
          </h1>

          <nav class="screen-nav screen-nav-right" aria-label="顶部菜单右侧">
            <button
              v-for="item in rightNavItems"
              :key="item.key"
              type="button"
              class="screen-nav-item"
              :class="{ active: selectedNav === item.key }"
              @click="openView(item.key)"
            >
              {{ item.label }}
            </button>
          </nav>
        </div>
      </header>

      <!--
      <div class="query-bar">
        <label class="query-item">
          <span>查询时间</span>
          <el-select
            v-model="selectedTimeRange"
            popper-class="query-popper"
            :teleported="false"
          >
            <el-option
              v-for="option in timeRangeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </label>
        <label class="query-item">
          <span>关区</span>
          <el-select
            v-model="selectedRegion"
            popper-class="query-popper"
            :teleported="false"
          >
            <el-option
              v-for="option in regionOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </label>
      </div>
      -->

      <HomePage
        v-if="activeView === 'home'"
        :key="`home-${pageRenderKey}`"
        :view-key="activeView"
        :refresh-key="homeRefreshKey"
        :selected-time-range="selectedTimeRange"
        :selected-region="selectedRegion"
        :region-label="selectedRegionLabel"
        :multiplier="queryMultiplier"
      />
      <YikuPage v-else-if="activeView === 'yiku'" :key="`yiku-${pageRenderKey}`" />
      <JinjingqianPage v-else-if="activeView === 'jinjingqian'" :key="`jinjingqian-${pageRenderKey}`" />
      <JinjingshiPage v-else-if="activeView === 'jinjingshi'" :key="`jinjingshi-${pageRenderKey}`" />
      <JinjinghouPage v-else-if="activeView === 'jinjinghou'" :key="`jinjinghou-${pageRenderKey}`" />
      <YinaoPage v-else-if="activeView === 'yinao'" :key="`yinao-${pageRenderKey}`" />
      <ChujingPage v-else-if="activeView === 'chujing'" :key="`chujing-${pageRenderKey}`" />
      <ZonghePage v-else :key="`zonghe-${pageRenderKey}`" />
    </section>
  </main>
</template>
