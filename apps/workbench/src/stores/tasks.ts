import { defineStore } from "pinia";
import { ref } from "vue";
import {
  getWorkspaceSnapshot,
  listTasks as listTasksApi
} from "../api/mock-client";
import type { AgentTask, WorkspaceSnapshot } from "../api/types";

export const useTasksStore = defineStore("tasks", () => {
  const recent = ref<AgentTask[]>([]);
  const workspace = ref<WorkspaceSnapshot | null>(null);
  const loading = ref(false);
  const error = ref("");

  async function fetchRecentTasks(): Promise<void> {
    loading.value = true;
    error.value = "";
    try {
      recent.value = await listTasksApi();
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载任务失败";
    } finally {
      loading.value = false;
    }
  }

  async function loadWorkspace(projectId: string): Promise<WorkspaceSnapshot | null> {
    loading.value = true;
    error.value = "";
    try {
      const snap = await getWorkspaceSnapshot(projectId);
      workspace.value = snap;
      return snap;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载工作区失败";
      workspace.value = null;
      return null;
    } finally {
      loading.value = false;
    }
  }

  function clearWorkspace(): void {
    workspace.value = null;
  }

  return {
    recent,
    workspace,
    loading,
    error,
    fetchRecentTasks,
    loadWorkspace,
    clearWorkspace
  };
});
