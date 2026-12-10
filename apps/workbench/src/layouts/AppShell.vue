<script setup lang="ts">
import { RouterLink, RouterView, useRoute } from "vue-router";

const route = useRoute();

const links = [
  { to: "/", label: "Dashboard", exact: true },
  { to: "/projects", label: "Projects", exact: false },
  { to: "/projects/new", label: "新建项目", exact: true },
  { to: "/settings", label: "Settings", exact: true },
  { to: "/editor", label: "编辑器", exact: true }
] as const;

function isActive(to: string, exact: boolean): boolean {
  if (exact) {
    return route.path === to;
  }
  return route.path === to || route.path.startsWith(`${to}/`);
}
</script>

<template>
  <div class="app-shell">
    <header class="shell-topbar">
      <div class="shell-brand">
        <strong>ScreenAgent</strong>
        <span>本地 AI 大屏工作台</span>
      </div>
      <nav class="shell-nav" aria-label="主导航">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="shell-nav-link"
          :class="{ active: isActive(link.to, link.exact) }"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <main class="shell-main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  display: grid;
  grid-template-rows: 56px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
}

.shell-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(7, 13, 24, 0.96);
}

.shell-brand {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.shell-brand span {
  color: #94a3b8;
  font-size: 13px;
  white-space: nowrap;
}

.shell-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.shell-nav-link {
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 6px 12px;
  color: #cbd5e1;
  font-size: 13px;
  text-decoration: none;
}

.shell-nav-link:hover {
  border-color: rgba(56, 189, 248, 0.35);
  color: #e2e8f0;
}

.shell-nav-link.active {
  border-color: rgba(56, 189, 248, 0.55);
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.shell-main {
  min-height: 0;
  overflow: auto;
  padding: 20px;
}
</style>
