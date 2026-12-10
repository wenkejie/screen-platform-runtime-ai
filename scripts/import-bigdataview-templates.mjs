#!/usr/bin/env node
/**
 * 将 BigDataView 原 HTML/JS/CSS 资源导入模版库。
 * 默认：在 mock/templates/html/bdv-* 建符号链接指向源码目录（省磁盘）。
 * TEMPLATES_COPY=1：完整复制资源包。
 *
 * 源码优先读取：
 * 1) BIGDATAVIEW_WEB 环境变量
 * 2) .tmp/BigDataView/src/web
 * 3) 自动从 Gitee 稀疏拉取
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
  cpSync
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { discoverHtmlModules } from "../apps/workbench/src/html-modules-discover.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(root, "scripts/bigdataview-catalog.json");
const outDir = path.join(root, "mock/templates");
const htmlDir = path.join(outDir, "html");
const metaDir = path.join(outDir, "meta");
const indexPath = path.join(outDir, "index.json");
const defaultWeb = path.join(root, ".tmp/BigDataView/src/web");
const copyMode = process.env.TEMPLATES_COPY === "1";

function ensureBigDataViewWeb() {
  const fromEnv = process.env.BIGDATAVIEW_WEB;
  if (fromEnv && existsSync(fromEnv)) {
    return fromEnv;
  }
  if (existsSync(defaultWeb)) {
    return defaultWeb;
  }

  console.log("未找到 BigDataView web，开始从 Gitee 稀疏拉取…");
  const srcRoot = path.join(root, ".tmp/BigDataView");
  mkdirSync(srcRoot, { recursive: true });
  const repoDir = path.join(srcRoot, "src");
  if (!existsSync(path.join(repoDir, ".git"))) {
    rmSync(repoDir, { recursive: true, force: true });
    const clone = spawnSync(
      "git",
      [
        "-c",
        "http.version=HTTP/1.1",
        "clone",
        "--depth",
        "1",
        "--filter=blob:none",
        "--sparse",
        "https://gitee.com/iGaoWei/big-data-view.git",
        "src"
      ],
      { cwd: srcRoot, encoding: "utf8" }
    );
    if (clone.status !== 0) {
      throw new Error(clone.stderr || clone.stdout || "克隆 BigDataView 失败");
    }
  }
  const sparse = spawnSync("git", ["sparse-checkout", "set", "web"], {
    cwd: repoDir,
    encoding: "utf8"
  });
  if (sparse.status !== 0) {
    throw new Error(sparse.stderr || sparse.stdout || "sparse-checkout web 失败");
  }
  if (!existsSync(defaultWeb)) {
    throw new Error(`拉取后仍缺少目录：${defaultWeb}`);
  }
  return defaultWeb;
}

function findEntry(dir) {
  const preferred = [
    "index.html",
    "Index.html",
    "html/index.html",
    "views/index.html",
    "view/index.html",
    "page/index.html"
  ];
  for (const rel of preferred) {
    if (existsSync(path.join(dir, rel))) {
      return rel;
    }
  }
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.shift();
    if (current === undefined) {
      break;
    }
    for (const name of readdirSync(current)) {
      const full = path.join(current, name);
      const stat = lstatSync(full);
      if (stat.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (name.toLowerCase() === "index.html") {
        return path.relative(dir, full).split(path.sep).join("/");
      }
    }
  }
  throw new Error(`未找到入口 HTML：${dir}`);
}

function linkOrCopy(source, target) {
  rmSync(target, { recursive: true, force: true });
  if (copyMode) {
    cpSync(source, target, { recursive: true });
    return;
  }
  symlinkSync(source, target, "dir");
}

function main() {
  const webRoot = ensureBigDataViewWeb();
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  const now = new Date().toISOString();
  mkdirSync(htmlDir, { recursive: true });
  mkdirSync(metaDir, { recursive: true });

  for (const name of readdirSync(outDir)) {
    if (name.startsWith("bdv-") && name.endsWith(".json")) {
      unlinkSync(path.join(outDir, name));
    }
  }
  for (const name of readdirSync(htmlDir)) {
    if (name.startsWith("bdv-")) {
      rmSync(path.join(htmlDir, name), { recursive: true, force: true });
    }
  }
  if (existsSync(metaDir)) {
    for (const name of readdirSync(metaDir)) {
      if (name.startsWith("bdv-")) {
        rmSync(path.join(metaDir, name), { recursive: true, force: true });
      }
    }
  }

  const existingIndex = existsSync(indexPath)
    ? JSON.parse(readFileSync(indexPath, "utf8"))
    : { items: [] };
  const kept = (existingIndex.items ?? []).filter((item) => !String(item.id).startsWith("bdv-"));

  const imported = [];
  for (const item of catalog.items) {
    const sourceDir = path.join(webRoot, item.folder);
    if (!existsSync(sourceDir)) {
      console.warn(`跳过缺失目录：${item.folder}`);
      continue;
    }
    const id = `bdv-${item.code}`;
    const target = path.join(htmlDir, id);
    const entry = findEntry(sourceDir);
    linkOrCopy(sourceDir, target);

    const entryAbs = path.join(target, entry);
    let modulesCount = 0;
    try {
      const html = readFileSync(entryAbs, "utf8");
      const modulesDoc = discoverHtmlModules(html, { templateId: id });
      const metaPath = path.join(metaDir, id);
      mkdirSync(metaPath, { recursive: true });
      writeFileSync(path.join(metaPath, "modules.json"), `${JSON.stringify(modulesDoc, null, 2)}\n`, "utf8");
      modulesCount = modulesDoc.modules.length;
    } catch (error) {
      console.warn(`模块扫描失败 ${id}:`, error instanceof Error ? error.message : error);
    }

    imported.push({
      id,
      name: item.title,
      format: "html",
      origin: "external",
      entry,
      path: `html/${id}/${entry}`,
      modulesPath: `meta/${id}/modules.json`,
      assetBase: `/template-assets/${id}/`,
      previewUrl: `/template-assets/${id}/${entry}`,
      description: `外部导入素材（BigDataView「${item.folder}」）。完整「AI 重构为自建模版」后续实现；当前仅作外部资源预览。模块草稿 ${String(modulesCount)} 个。`,
      tags: ["bigdataview", "html", "external", `bdv-${item.code}`],
      updatedAt: now,
      source: {
        project: "iGaoWei/BigDataView",
        folder: item.folder
      }
    });
  }

  const nextIndex = {
    items: [...kept, ...imported].sort((a, b) => String(a.id).localeCompare(String(b.id)))
  };
  writeFileSync(indexPath, `${JSON.stringify(nextIndex, null, 2)}\n`, "utf8");
  console.log(
    `imported ${String(imported.length)} HTML templates into mock/templates/html (${copyMode ? "copy" : "symlink"})`
  );
  console.log(`module drafts written to mock/templates/meta/bdv-*/modules.json`);
  console.log(`index items: ${String(nextIndex.items.length)}`);
}

main();
