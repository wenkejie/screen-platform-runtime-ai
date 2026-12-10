import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@screen-platform/protocol": path.resolve(root, "packages/protocol/src/index.ts"),
      "@screen-platform/runtime-core": path.resolve(root, "packages/runtime-core/src/index.ts"),
      "@screen-platform/datasource-engine": path.resolve(root, "packages/datasource-engine/src/index.ts"),
      "@screen-platform/chart-engine": path.resolve(root, "packages/chart-engine/src/index.ts"),
      "@screen-platform/theme": path.resolve(root, "packages/theme/src/index.ts"),
      "@screen-platform/shared": path.resolve(root, "shared/src/index.ts"),
      "@screen-platform/widget-engine": path.resolve(root, "packages/widget-engine/src/index.ts"),
      "@screen-platform/screen-agent": path.resolve(root, "packages/screen-agent/src/index.ts")
    }
  },
  test: {
    include: [
      "packages/**/*.test.ts",
      "packages/screen-schema/src/**/*.test.ts",
      "apps/workbench/**/*.test.ts"
    ],
    passWithNoTests: true
  }
});
