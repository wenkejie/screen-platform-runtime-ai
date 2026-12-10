import { createRouter, createWebHashHistory } from "vue-router";
import PreviewPage from "./PreviewPage.vue";
import WorkbenchPage from "./WorkbenchPage.vue";

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "workbench", component: WorkbenchPage },
    { path: "/preview", name: "preview", component: PreviewPage }
  ]
});
