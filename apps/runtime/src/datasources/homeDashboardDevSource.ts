import { ref, watch } from "vue";

export type HomeDashboardDataSource = "mock" | "api";

const STORAGE_KEY = "screen-platform.home-dashboard-data-source";

function readStoredSource(): HomeDashboardDataSource | null {
  if (typeof localStorage === "undefined") {
    return null;
  }

  const stored = localStorage.getItem(STORAGE_KEY);

  if (stored === "mock" || stored === "api") {
    return stored;
  }

  return null;
}

function resolveDefaultDevSource(): HomeDashboardDataSource {
  const configuredSource = import.meta.env.VITE_HOME_DASHBOARD_DATA_SOURCE?.trim();

  if (configuredSource === "mock" || configuredSource === "api") {
    return configuredSource;
  }

  return "mock";
}

export const devHomeDashboardDataSource = ref<HomeDashboardDataSource>(
  readStoredSource() ?? resolveDefaultDevSource()
);

if (import.meta.env.DEV) {
  watch(
    devHomeDashboardDataSource,
    (source) => {
      localStorage.setItem(STORAGE_KEY, source);
    },
    { immediate: true }
  );
}

export function setDevHomeDashboardDataSource(source: HomeDashboardDataSource): void {
  devHomeDashboardDataSource.value = source;
}
