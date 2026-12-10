import { defineStore } from "pinia";
import { ref } from "vue";
import { resolveApiBaseUrl } from "../api-health";

const STORAGE_KEY = "screenagent.workbench.settings.v1";

export interface WorkbenchSettings {
  useMockApi: boolean;
  visionModel: string;
  textModel: string;
  codeModel: string;
  runnerViewportWidth: number;
  runnerViewportHeight: number;
}

const defaults: WorkbenchSettings = {
  useMockApi: true,
  visionModel: "vision-mock",
  textModel: "text-mock",
  codeModel: "code-mock",
  runnerViewportWidth: 1920,
  runnerViewportHeight: 1080
};

function load(): WorkbenchSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...defaults };
    }
    const parsed = JSON.parse(raw) as Partial<WorkbenchSettings>;
    return { ...defaults, ...parsed };
  } catch {
    return { ...defaults };
  }
}

export const useSettingsStore = defineStore("settings", () => {
  const draft = ref<WorkbenchSettings>(load());
  const apiBaseUrl = ref(resolveApiBaseUrl());

  function save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft.value));
    apiBaseUrl.value = resolveApiBaseUrl();
  }

  function reset(): void {
    draft.value = { ...defaults };
    save();
  }

  return {
    draft,
    apiBaseUrl,
    save,
    reset
  };
});
