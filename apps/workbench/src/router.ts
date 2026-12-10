import { createRouter, createWebHashHistory } from "vue-router";
import AppShell from "./layouts/AppShell.vue";
import CreateProjectPage from "./pages/CreateProjectPage.vue";
import DashboardPage from "./pages/DashboardPage.vue";
import ProjectsPage from "./pages/ProjectsPage.vue";
import ProjectWorkspacePage from "./pages/ProjectWorkspacePage.vue";
import SettingsPage from "./pages/SettingsPage.vue";
import PreviewPage from "./PreviewPage.vue";
import WorkbenchPage from "./WorkbenchPage.vue";

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: "/",
      component: AppShell,
      children: [
        { path: "", name: "dashboard", component: DashboardPage },
        { path: "projects", name: "projects", component: ProjectsPage },
        { path: "projects/new", name: "project-create", component: CreateProjectPage },
        {
          path: "projects/:id",
          name: "project-workspace",
          component: ProjectWorkspacePage
        },
        { path: "settings", name: "settings", component: SettingsPage }
      ]
    },
    { path: "/editor", name: "editor", component: WorkbenchPage },
    { path: "/preview", name: "preview", component: PreviewPage }
  ]
});
