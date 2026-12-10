#!/usr/bin/env node
/**
 * 为已有 HTML 模版补生成 / 刷新旁路 modules.json（不改原 HTML）。
 * 用法：pnpm templates:modules
 * 可选：TEMPLATES_MODULES_FORCE=1 覆盖已确认清单
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverHtmlModules } from "../apps/workbench/src/html-modules-discover.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "mock/templates");
const htmlDir = path.join(outDir, "html");
const metaDir = path.join(outDir, "meta");
const indexPath = path.join(outDir, "index.json");
const force = process.env.TEMPLATES_MODULES_FORCE === "1";

function main() {
  if (!existsSync(htmlDir)) {
    console.log("无 html 模版目录，跳过。");
    return;
  }
  mkdirSync(metaDir, { recursive: true });
  const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, "utf8")) : { items: [] };
  const htmlItems = (index.items ?? []).filter((item) => item.format === "html");
  const ids =
    htmlItems.length > 0
      ? htmlItems.map((item) => ({ id: item.id, entry: item.entry ?? "index.html" }))
      : readdirSync(htmlDir).map((id) => ({ id, entry: "index.html" }));

  let written = 0;
  let skipped = 0;
  for (const item of ids) {
    const metaFile = path.join(metaDir, item.id, "modules.json");
    if (existsSync(metaFile) && !force) {
      try {
        const existing = JSON.parse(readFileSync(metaFile, "utf8"));
        if (existing.status === "confirmed") {
          skipped += 1;
          continue;
        }
      } catch {
        // rewrite broken file
      }
    }
    const entryPath = path.join(htmlDir, item.id, item.entry);
    if (!existsSync(entryPath)) {
      console.warn(`跳过缺失入口：${item.id}/${item.entry}`);
      continue;
    }
    const doc = discoverHtmlModules(readFileSync(entryPath, "utf8"), { templateId: item.id });
    mkdirSync(path.dirname(metaFile), { recursive: true });
    writeFileSync(metaFile, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    written += 1;
    console.log(`${item.id}: ${String(doc.modules.length)} modules`);
  }
  console.log(`done. written=${String(written)} skippedConfirmed=${String(skipped)}`);
}

main();
