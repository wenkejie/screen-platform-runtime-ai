import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  createProject as createProjectApi,
  getProject as getProjectApi,
  listProjects as listProjectsApi
} from "../api/mock-client";
import type { CreateProjectInput, Project } from "../api/types";

export const useProjectsStore = defineStore("projects", () => {
  const items = ref<Project[]>([]);
  const loading = ref(false);
  const error = ref("");
  const search = ref("");

  const filtered = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (q === "") {
      return items.value;
    }
    return items.value.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  });

  const stats = computed(() => ({
    total: items.value.length,
    draft: items.value.filter((item) => item.status === "draft").length,
    running: items.value.filter((item) => item.status === "running").length,
    ready: items.value.filter((item) => item.status === "ready").length,
    failed: items.value.filter((item) => item.status === "failed").length
  }));

  async function fetchProjects(): Promise<void> {
    loading.value = true;
    error.value = "";
    try {
      items.value = await listProjectsApi();
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载项目失败";
    } finally {
      loading.value = false;
    }
  }

  async function fetchProject(id: string): Promise<Project | null> {
    loading.value = true;
    error.value = "";
    try {
      const project = await getProjectApi(id);
      if (project) {
        const idx = items.value.findIndex((item) => item.id === id);
        if (idx >= 0) {
          items.value[idx] = project;
        } else {
          items.value = [project, ...items.value];
        }
      }
      return project;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载项目失败";
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function createProject(input: CreateProjectInput): Promise<Project> {
    loading.value = true;
    error.value = "";
    try {
      const project = await createProjectApi(input);
      items.value = [project, ...items.value];
      return project;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "创建项目失败";
      throw err;
    } finally {
      loading.value = false;
    }
  }

  return {
    items,
    loading,
    error,
    search,
    filtered,
    stats,
    fetchProjects,
    fetchProject,
    createProject
  };
});
