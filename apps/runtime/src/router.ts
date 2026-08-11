import { createRouter, createWebHashHistory, type RouteRecordRaw } from "vue-router";
import ChujingPage from "./pages/ChujingPage.vue";
import HomePage from "./pages/HomePage.vue";
import JinjinghouPage from "./pages/JinjinghouPage.vue";
import JinjingqianPage from "./pages/JinjingqianPage.vue";
import JinjingshiPage from "./pages/JinjingshiPage.vue";
import YikuPage from "./pages/YikuPage.vue";
import YinaoPage from "./pages/YinaoPage.vue";
import ZonghePage from "./pages/ZonghePage.vue";

export const routes = [
  { path: "/", redirect: "/home" },
  { path: "/home", name: "home", component: HomePage },
  { path: "/yiku", name: "yiku", component: YikuPage },
  { path: "/jinjingqian", name: "jinjingqian", component: JinjingqianPage },
  { path: "/jinjingshi", name: "jinjingshi", component: JinjingshiPage },
  { path: "/jinjinghou", name: "jinjinghou", component: JinjinghouPage },
  { path: "/yinao", name: "yinao", component: YinaoPage },
  { path: "/chujing", name: "chujing", component: ChujingPage },
  { path: "/zonghe", name: "zonghe", component: ZonghePage },
  { path: "/:pathMatch(.*)*", redirect: "/home" }
] as const satisfies readonly RouteRecordRaw[];

export const router = createRouter({
  history: createWebHashHistory(),
  routes
});
