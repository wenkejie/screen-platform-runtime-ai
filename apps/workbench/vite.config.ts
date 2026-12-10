import path from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, loadEnv } from "vite";
import { deepseekProxyPlugin } from "./vite-deepseek-plugin";
import { mockLibraryPlugin } from "./vite-mock-library-plugin";

const appDir = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = path.resolve(appDir, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, appDir, "");
  for (const key of ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "DEEPSEEK_MODEL"]) {
    const value = env[key];
    if (value !== undefined && value !== "" && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return {
    base: "./",
    plugins: [vue(), deepseekProxyPlugin(), mockLibraryPlugin(repoRoot)],
    resolve: {
      alias: {
        "@screen-platform/protocol": path.resolve(appDir, "../../packages/protocol/src/index.ts"),
        "@screen-platform/runtime-core": path.resolve(appDir, "../../packages/runtime-core/src/index.ts"),
        "@screen-platform/runtime-vue": path.resolve(appDir, "../../packages/runtime-vue/src/index.ts"),
        "@screen-platform/screen-agent": path.resolve(appDir, "../../packages/screen-agent/src/index.ts"),
        "@screen-platform/datasource-engine": path.resolve(appDir, "../../packages/datasource-engine/src/index.ts"),
        "@screen-platform/chart-engine": path.resolve(appDir, "../../packages/chart-engine/src/index.ts"),
        "@screen-platform/theme": path.resolve(appDir, "../../packages/theme/src/index.ts"),
        "@screen-platform/shared": path.resolve(appDir, "../../shared/src/index.ts"),
        "@screen-platform/widget-engine": path.resolve(appDir, "../../packages/widget-engine/src/index.ts")
      }
    },
    server: {
      host: "0.0.0.0",
      port: 5174
    }
  };
});
