import fs from "node:fs";
import path from "node:path";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin } from "vite";

type RuntimeBuildMode = "web" | "embed" | "file-open" | "standalone";

function resolveRuntimeBuildMode(mode: string): RuntimeBuildMode {
  if (mode === "embed" || mode === "file-open" || mode === "standalone") {
    return mode;
  }

  return "web";
}

function fileCompatibleReleasePlugin(buildMode: RuntimeBuildMode): Plugin {
  let outDir = "";

  return {
    name: "screen-platform-file-compatible-release",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (buildMode !== "file-open" && buildMode !== "standalone") {
        return;
      }

      const htmlPath = path.join(outDir, "index.html");
      const jsPath = path.join(outDir, "assets/runtime.js");
      const html = fs.readFileSync(htmlPath, "utf8");
      const js = fs.readFileSync(jsPath, "utf8");
      const extracted = extractInjectedCss(js);

      if (buildMode === "standalone") {
        const standaloneHtml = html
          .replace(/<script[^>]+src="\.\/assets\/runtime\.js"><\/script>/, "")
          .replace(
            "</head>",
            `    <style>\n${escapeStyleContent(extracted.css)}\n    </style>\n  </head>`
          )
          .replace(
            "</body>",
            `    <script>\n${escapeScriptContent(extracted.js)}\n    </script>\n  </body>`
          );

        fs.writeFileSync(htmlPath, standaloneHtml);
        fs.rmSync(path.join(outDir, "assets"), { recursive: true, force: true });
        return;
      }

      fs.writeFileSync(path.join(outDir, "assets/runtime.css"), extracted.css);
      fs.writeFileSync(jsPath, extracted.js);
      fs.writeFileSync(
        htmlPath,
        [
          "<!doctype html>",
          '<html lang="zh-CN">',
          "  <head>",
          '    <meta charset="UTF-8" />',
          '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
          "    <title>screen-platform runtime</title>",
          '    <link rel="stylesheet" href="./assets/runtime.css" />',
          "  </head>",
          "  <body>",
          '    <div id="app"></div>',
          '    <script src="./assets/runtime.js"></script>',
          "  </body>",
          "</html>",
          ""
        ].join("\n")
      );
    }
  };
}

function extractInjectedCss(js: string): { css: string; js: string } {
  const styleInjectionPattern =
    /^\(function\(\)\{"use strict";var ([A-Za-z_$][\w$]*)=document\.createElement\("style"\);\1\.textContent=`([\s\S]*?)`,document\.head\.appendChild\(\1\);/;
  const match = js.match(styleInjectionPattern);

  if (!match) {
    return { css: "", js };
  }

  return {
    css: unescapeTemplateLiteral(match[2] ?? ""),
    js: `(function(){"use strict";${js.slice(match[0].length)}`
  };
}

function unescapeTemplateLiteral(value: string): string {
  return value.replace(/\\`/g, "`").replace(/\\\$/g, "$");
}

function escapeStyleContent(value: string): string {
  return value.replace(/<\/style>/gi, "<\\/style>");
}

function escapeScriptContent(value: string): string {
  return value.replace(/<\/script>/gi, "<\\/script>");
}

export default defineConfig(({ mode }) => {
  const buildMode = resolveRuntimeBuildMode(mode);
  const isFileCompatible = buildMode === "file-open" || buildMode === "standalone";

  return {
    base: "./",
    plugins: [vue(), fileCompatibleReleasePlugin(buildMode)],
    build: {
      cssCodeSplit: true,
      ...(isFileCompatible
        ? {
            rollupOptions: {
              output: {
                format: "iife",
                inlineDynamicImports: true,
                entryFileNames: "assets/runtime.js",
                assetFileNames: (assetInfo) =>
                  assetInfo.name?.endsWith(".css")
                    ? "assets/runtime.css"
                    : "assets/[name][extname]"
              }
            }
          }
        : {})
    },
    server: {
      host: "0.0.0.0",
      proxy: {
        "/rest": {
          target: "http://localhost:16010/kpil",
          changeOrigin: true
        }
      }
    }
  };
});
