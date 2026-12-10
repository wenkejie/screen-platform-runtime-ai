import { createRouter, createWebHashHistory } from "vue-router";
import ScreenView from "./views/Screen.vue";

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: "/", name: "screen", component: ScreenView }]
});
