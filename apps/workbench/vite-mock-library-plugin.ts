import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Connect, Plugin } from "vite";
import {
  annotateHtmlWithModules,
  discoverHtmlModules,
  normalizeModulesDocument,
  type ModulesDocument
} from "./src/html-modules-discover";
import { isSafeLibraryId, normalizeLibraryWritePayload } from "./mock-library-helpers";
import { rewriteTemplateHtml, rewriteTemplateScript } from "./template-preview-rewrite";

const shimDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "template-shims");
const EDITABLE_EXT = new Set([
  ".html",
  ".htm",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".txt",
  ".md",
  ".less",
  ".scss"
]);
const MAX_EDIT_BYTES = 1_500_000;

type LibraryKind = "screens" | "templates";

type LibraryOrigin = "internal" | "external";

interface LibraryItem {
  id: string;
  name: string;
  updatedAt: string;
  path: string;
  description?: string;
  tags?: string[];
  format?: "screen" | "html";
  origin?: LibraryOrigin;
  entry?: string;
  assetBase?: string;
  previewUrl?: string;
  source?: {
    project?: string;
    folder?: string;
  };
}

interface LibraryIndex {
  items: LibraryItem[];
}

interface HttpResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string | Buffer) => void;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".map": "application/json"
};

export function mockLibraryPlugin(repoRoot: string): Plugin {
  return {
    name: "mock-library",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? "";

        if (url.startsWith("/template-shims/")) {
          void serveTemplateShim({
            url,
            method: req.method ?? "GET",
            res
          }).catch((error: unknown) => {
            sendJson(res, 500, {
              error: error instanceof Error ? error.message : "模版垫片读取失败"
            });
          });
          return;
        }

        if (url.startsWith("/template-assets/")) {
          void serveTemplateAsset({
            url,
            method: req.method ?? "GET",
            res,
            repoRoot
          }).catch((error: unknown) => {
            sendJson(res, 500, {
              error: error instanceof Error ? error.message : "静态模版资源读取失败"
            });
          });
          return;
        }

        if (!url.startsWith("/api/mock-screens") && !url.startsWith("/api/mock-templates")) {
          next();
          return;
        }

        const kind: LibraryKind = url.startsWith("/api/mock-templates") ? "templates" : "screens";
        const basePath = kind === "templates" ? "/api/mock-templates" : "/api/mock-screens";
        const rest = url.slice(basePath.length).split("?")[0] ?? "";

        void handleLibraryRequest({
          kind,
          method: req.method ?? "GET",
          rest,
          req,
          res,
          repoRoot
        }).catch((error: unknown) => {
          sendJson(res, 500, {
            error: error instanceof Error ? error.message : "mock 库操作失败"
          });
        });
      });
    }
  };
}

async function serveTemplateAsset(input: {
  url: string;
  method: string;
  res: HttpResponse;
  repoRoot: string;
}): Promise<void> {
  if (input.method !== "GET" && input.method !== "HEAD") {
    sendJson(input.res, 405, { error: "静态资源只支持 GET。" });
    return;
  }

  const rawPath = decodeURIComponent(input.url.split("?")[0] ?? "").replace(/^\/template-assets\//, "");
  const parts = rawPath.split("/").filter((part) => part !== "" && part !== "." && part !== "..");
  const id = parts[0];
  if (id === undefined || !isSafeLibraryId(id)) {
    sendJson(input.res, 400, { error: "非法模版资源路径。" });
    return;
  }

  const htmlRoot = path.join(input.repoRoot, "mock/templates/html", id);
  if (!existsSync(htmlRoot)) {
    sendJson(input.res, 404, { error: `未找到模版资源 ${id}` });
    return;
  }

  const rootReal = realpathSync(htmlRoot);
  const rel = parts.slice(1).join("/") || "index.html";
  const filePath = path.resolve(rootReal, rel);
  if (!filePath.startsWith(rootReal)) {
    sendJson(input.res, 400, { error: "非法模版资源路径。" });
    return;
  }

  let finalPath = filePath;
  if (existsSync(finalPath) && lstatSync(finalPath).isDirectory()) {
    finalPath = path.join(finalPath, "index.html");
  }
  if (!existsSync(finalPath) || !lstatSync(finalPath).isFile()) {
    sendJson(input.res, 404, { error: "资源不存在。" });
    return;
  }

  const ext = path.extname(finalPath).toLowerCase();
  input.res.statusCode = 200;
  input.res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
  input.res.setHeader("Cache-Control", "no-store");
  if (input.method === "HEAD") {
    input.res.end();
    return;
  }

  if (ext === ".html" || ext === ".htm") {
    const html = readFileSync(finalPath, "utf8");
    const query = input.url.includes("?") ? (input.url.split("?")[1] ?? "") : "";
    const editMode = new URLSearchParams(query).get("edit") === "1";
    let annotatedHtml = html;
    if (editMode) {
      const modulesDoc = readModulesDocument(input.repoRoot, id);
      if (modulesDoc !== null && Array.isArray(modulesDoc.modules) && modulesDoc.modules.length > 0) {
        annotatedHtml = annotateHtmlWithModules(html, modulesDoc);
      }
    }
    input.res.end(rewriteTemplateHtml(html, { editMode, annotatedHtml }));
    return;
  }
  if (ext === ".js" || ext === ".mjs") {
    const source = readFileSync(finalPath, "utf8");
    input.res.end(rewriteTemplateScript(source));
    return;
  }

  input.res.end(readFileSync(finalPath));
}

async function serveTemplateShim(input: {
  url: string;
  method: string;
  res: HttpResponse;
}): Promise<void> {
  if (input.method !== "GET" && input.method !== "HEAD") {
    sendJson(input.res, 405, { error: "垫片只支持 GET。" });
    return;
  }
  const name = decodeURIComponent(input.url.split("?")[0] ?? "")
    .replace(/^\/template-shims\//, "")
    .replace(/^\/+/, "");
  if (name.includes("..") || name.includes("/") || name.includes("\\") || name === "") {
    sendJson(input.res, 400, { error: "非法垫片路径。" });
    return;
  }
  const filePath = path.join(shimDir, name);
  if (!existsSync(filePath) || !lstatSync(filePath).isFile()) {
    sendJson(input.res, 404, { error: "垫片不存在。" });
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  input.res.statusCode = 200;
  input.res.setHeader("Content-Type", MIME[ext] ?? "application/javascript; charset=utf-8");
  input.res.setHeader("Cache-Control", "no-store");
  if (input.method === "HEAD") {
    input.res.end();
    return;
  }
  input.res.end(readFileSync(filePath));
}

async function handleLibraryRequest(input: {
  kind: LibraryKind;
  method: string;
  rest: string;
  req: Connect.IncomingMessage;
  res: HttpResponse;
  repoRoot: string;
}): Promise<void> {
  const dir = path.join(input.repoRoot, "mock", input.kind);
  ensureDir(dir);

  if (input.rest === "" || input.rest === "/") {
    if (input.method === "GET") {
      sendJson(input.res, 200, { items: listItems(dir, input.kind) });
      return;
    }
    sendJson(input.res, 405, { error: "列表接口只支持 GET。" });
    return;
  }

  const restPath = decodeURIComponent((input.rest.split("?")[0] ?? "").replace(/^\//, ""));
  const segments = restPath.split("/").filter((part) => part !== "");
  const id = segments[0];
  if (id === undefined || !isSafeLibraryId(id)) {
    sendJson(input.res, 400, { error: "id 只能包含小写字母、数字与连字符。" });
    return;
  }

  const indexItem = readIndex(dir).items.find((item) => item.id === id);
  const filePath = path.join(dir, `${id}.json`);
  const htmlPath = path.join(dir, "html", id);
  const subAction = segments[1];
  const nestedPath = segments.slice(2).join("/");

  if (subAction === "files") {
    if (input.kind !== "templates") {
      sendJson(input.res, 400, { error: "仅模版库支持源码文件编辑。" });
      return;
    }
    await handleHtmlSourceRequest({
      method: input.method,
      id,
      nestedPath,
      htmlPath,
      entry: indexItem?.entry ?? "index.html",
      req: input.req,
      res: input.res
    });
    return;
  }

  if (subAction === "modules") {
    if (input.kind !== "templates") {
      sendJson(input.res, 400, { error: "仅模版库支持模块清单。" });
      return;
    }
    await handleModulesRequest({
      method: input.method,
      id,
      nestedPath,
      htmlPath,
      entry: indexItem?.entry ?? "index.html",
      repoRoot: input.repoRoot,
      req: input.req,
      res: input.res
    });
    return;
  }

  if (input.method === "GET") {
    if (indexItem?.format === "html" || (!existsSync(filePath) && existsSync(htmlPath))) {
      const entry = indexItem?.entry ?? "index.html";
      sendJson(input.res, 200, {
        id,
        format: "html",
        name: indexItem?.name ?? id,
        entry,
        previewUrl: indexItem?.previewUrl ?? `/template-assets/${id}/${entry}`,
        assetBase: indexItem?.assetBase ?? `/template-assets/${id}/`,
        item: indexItem ?? null
      });
      return;
    }
    if (!existsSync(filePath)) {
      sendJson(input.res, 404, { error: `未找到 ${id}` });
      return;
    }
    const config = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
    sendJson(input.res, 200, { id, format: "screen", config });
    return;
  }

  if (input.method === "PUT") {
    if (indexItem?.format === "html") {
      sendJson(input.res, 400, { error: "HTML 原版模版不支持用 ScreenConfig 覆盖，请编辑元数据或重新导入。" });
      return;
    }
    const bodyText = await readBody(input.req);
    let body: unknown;
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      sendJson(input.res, 400, { error: "请求体不是合法 JSON。" });
      return;
    }

    const payload = normalizeLibraryWritePayload(body, id);
    if ("error" in payload) {
      sendJson(input.res, 400, { error: payload.error });
      return;
    }

    writeFileSync(filePath, `${JSON.stringify(payload.config, null, 2)}\n`, "utf8");
    upsertIndex(dir, {
      id: payload.id,
      name: payload.name,
      format: "screen",
      updatedAt: new Date().toISOString(),
      path: `${payload.id}.json`,
      ...(input.kind === "templates" ? { origin: "internal" as const } : {}),
      ...(payload.description === undefined ? {} : { description: payload.description }),
      ...(payload.tags === undefined ? {} : { tags: [...payload.tags] })
    });
    sendJson(input.res, 200, { ok: true, id: payload.id, path: `mock/${input.kind}/${payload.id}.json` });
    return;
  }

  if (input.method === "DELETE") {
    if (indexItem?.format === "html" || existsSync(htmlPath)) {
      rmSync(htmlPath, { recursive: true, force: true });
      removeIndexItem(dir, id);
      sendJson(input.res, 200, { ok: true, id });
      return;
    }
    if (!existsSync(filePath)) {
      sendJson(input.res, 404, { error: `未找到 ${id}` });
      return;
    }
    unlinkSync(filePath);
    removeIndexItem(dir, id);
    sendJson(input.res, 200, { ok: true, id });
    return;
  }

  if (input.method === "PATCH") {
    // 仅更新 index 元数据（名称/描述/标签），保留 html/screen 本体
    const bodyText = await readBody(input.req);
    let body: unknown;
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      sendJson(input.res, 400, { error: "请求体不是合法 JSON。" });
      return;
    }
    if (typeof body !== "object" || body === null) {
      sendJson(input.res, 400, { error: "请求体必须是对象。" });
      return;
    }
    const record = body as Record<string, unknown>;
    const current = indexItem ?? (existsSync(filePath)
      ? {
          id,
          name: id,
          updatedAt: new Date().toISOString(),
          path: `${id}.json`,
          format: "screen" as const
        }
      : undefined);
    if (current === undefined) {
      sendJson(input.res, 404, { error: `未找到 ${id}` });
      return;
    }
    const nextName =
      typeof record.name === "string" && record.name.trim() !== "" ? record.name.trim() : current.name;
    const nextDescription =
      typeof record.description === "string" ? record.description.trim() : current.description;
    const nextTags = Array.isArray(record.tags)
      ? record.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "")
      : current.tags;
    const next: LibraryItem = {
      ...current,
      name: nextName,
      updatedAt: new Date().toISOString(),
      ...(nextDescription === undefined || nextDescription === "" ? {} : { description: nextDescription }),
      ...(nextTags === undefined ? {} : { tags: nextTags })
    };
    upsertIndex(dir, next);
    sendJson(input.res, 200, { ok: true, item: next });
    return;
  }

  sendJson(input.res, 405, { error: "不支持的方法。" });
}

function resolveItemOrigin(item: LibraryItem): LibraryOrigin {
  if (item.origin === "internal" || item.origin === "external") {
    return item.origin;
  }
  return item.format === "html" ? "external" : "internal";
}

function withResolvedOrigin(item: LibraryItem): LibraryItem {
  return { ...item, origin: resolveItemOrigin(item) };
}

function listItems(dir: string, kind: LibraryKind): LibraryItem[] {
  const index = readIndex(dir);
  if (index.items.length > 0) {
    return index.items.map(withResolvedOrigin);
  }

  return readdirSync(dir)
    .filter((name) => name.endsWith(".json") && name !== "index.json")
    .map((name) => {
      const itemId = name.replace(/\.json$/, "");
      const raw = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as Record<string, unknown>;
      const item: LibraryItem = {
        id: itemId,
        name: typeof raw.name === "string" ? raw.name : itemId,
        updatedAt: new Date(0).toISOString(),
        path: name,
        format: "screen",
        origin: "internal"
      };
      if (kind === "templates") {
        item.description = "";
        item.tags = [];
      }
      return withResolvedOrigin(item);
    });
}

function readIndex(dir: string): LibraryIndex {
  const indexPath = path.join(dir, "index.json");
  if (!existsSync(indexPath)) {
    return { items: [] };
  }
  try {
    const parsed = JSON.parse(readFileSync(indexPath, "utf8")) as LibraryIndex;
    return Array.isArray(parsed.items) ? parsed : { items: [] };
  } catch {
    return { items: [] };
  }
}

function upsertIndex(dir: string, item: LibraryItem): void {
  const index = readIndex(dir);
  const nextItems = [item, ...index.items.filter((entry) => entry.id !== item.id)];
  writeFileSync(path.join(dir, "index.json"), `${JSON.stringify({ items: nextItems }, null, 2)}\n`, "utf8");
}

function removeIndexItem(dir: string, id: string): void {
  const index = readIndex(dir);
  const nextItems = index.items.filter((entry) => entry.id !== id);
  writeFileSync(path.join(dir, "index.json"), `${JSON.stringify({ items: nextItems }, null, 2)}\n`, "utf8");
}

async function handleModulesRequest(input: {
  method: string;
  id: string;
  nestedPath: string;
  htmlPath: string;
  entry: string;
  repoRoot: string;
  req: Connect.IncomingMessage;
  res: HttpResponse;
}): Promise<void> {
  const action = input.nestedPath.split("/")[0] ?? "";

  if (input.method === "GET" && action === "") {
    const existing = readModulesDocument(input.repoRoot, input.id);
    if (existing !== null) {
      sendJson(input.res, 200, existing);
      return;
    }
    const discovered = discoverModulesForTemplate(input.htmlPath, input.entry, input.id);
    writeModulesDocument(input.repoRoot, input.id, discovered);
    sendJson(input.res, 200, discovered);
    return;
  }

  if (input.method === "POST" && action === "discover") {
    const discovered = discoverModulesForTemplate(input.htmlPath, input.entry, input.id);
    writeModulesDocument(input.repoRoot, input.id, discovered);
    sendJson(input.res, 200, discovered);
    return;
  }

  if (input.method === "PUT" && action === "") {
    const bodyText = await readBody(input.req);
    let body: unknown;
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      sendJson(input.res, 400, { error: "请求体不是合法 JSON。" });
      return;
    }
    const normalized = normalizeModulesDocument(body);
    if (!normalized.ok) {
      sendJson(input.res, 400, { error: normalized.error });
      return;
    }
    const value = {
      ...normalized.value,
      templateId: input.id
    };
    writeModulesDocument(input.repoRoot, input.id, value);
    sendJson(input.res, 200, value);
    return;
  }

  sendJson(input.res, 405, { error: "modules 支持 GET、PUT、POST /discover。" });
}

function discoverModulesForTemplate(htmlPath: string, entry: string, id: string): ModulesDocument {
  if (!existsSync(htmlPath)) {
    return {
      schemaVersion: "1.0.0",
      templateId: id,
      status: "empty",
      generatedAt: new Date().toISOString(),
      modules: []
    };
  }
  const entryPath = path.join(htmlPath, entry);
  const htmlFile = existsSync(entryPath) ? entryPath : path.join(realpathSync(htmlPath), entry);
  if (!existsSync(htmlFile)) {
    return {
      schemaVersion: "1.0.0",
      templateId: id,
      status: "empty",
      generatedAt: new Date().toISOString(),
      modules: []
    };
  }
  return discoverHtmlModules(readFileSync(htmlFile, "utf8"), { templateId: id });
}

function modulesMetaPath(repoRoot: string, id: string): string {
  return path.join(repoRoot, "mock/templates/meta", id, "modules.json");
}

function readModulesDocument(repoRoot: string, id: string): ModulesDocument | null {
  const filePath = modulesMetaPath(repoRoot, id);
  if (!existsSync(filePath)) {
    return null;
  }
  try {
    const normalized = normalizeModulesDocument(JSON.parse(readFileSync(filePath, "utf8")) as unknown);
    return normalized.ok ? normalized.value : null;
  } catch {
    return null;
  }
}

function writeModulesDocument(repoRoot: string, id: string, doc: ModulesDocument): void {
  const filePath = modulesMetaPath(repoRoot, id);
  ensureDir(path.dirname(filePath));
  writeFileSync(filePath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
}

async function handleHtmlSourceRequest(input: {
  method: string;
  id: string;
  nestedPath: string;
  htmlPath: string;
  entry: string;
  req: Connect.IncomingMessage;
  res: HttpResponse;
}): Promise<void> {
  if (!existsSync(input.htmlPath)) {
    sendJson(input.res, 404, { error: `未找到 HTML 模版 ${input.id}` });
    return;
  }

  if (input.nestedPath === "" && input.method === "GET") {
    const rootReal = realpathSync(input.htmlPath);
    sendJson(input.res, 200, {
      id: input.id,
      entry: input.entry,
      files: listEditableFiles(rootReal)
    });
    return;
  }

  if (input.nestedPath === "") {
    sendJson(input.res, 405, { error: "文件列表只支持 GET。" });
    return;
  }

  const relative = normalizeEditableRelativePath(input.nestedPath);
  if (relative === undefined) {
    sendJson(input.res, 400, { error: "非法文件路径。" });
    return;
  }

  if (input.method === "GET") {
    const rootReal = realpathSync(input.htmlPath);
    const absolute = resolveInsideRoot(rootReal, relative);
    if (absolute === undefined || !existsSync(absolute) || !lstatSync(absolute).isFile()) {
      sendJson(input.res, 404, { error: "文件不存在。" });
      return;
    }
    const stat = lstatSync(absolute);
    if (stat.size > MAX_EDIT_BYTES) {
      sendJson(input.res, 413, { error: "文件过大，无法在线编辑。" });
      return;
    }
    sendJson(input.res, 200, {
      id: input.id,
      path: relative,
      content: readFileSync(absolute, "utf8")
    });
    return;
  }

  if (input.method === "PUT") {
    const bodyText = await readBody(input.req);
    let body: unknown;
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      sendJson(input.res, 400, { error: "请求体不是合法 JSON。" });
      return;
    }
    if (typeof body !== "object" || body === null) {
      sendJson(input.res, 400, { error: "请求体必须是对象。" });
      return;
    }
    const content = (body as Record<string, unknown>).content;
    if (typeof content !== "string") {
      sendJson(input.res, 400, { error: "缺少 content 字符串。" });
      return;
    }
    if (Buffer.byteLength(content, "utf8") > MAX_EDIT_BYTES) {
      sendJson(input.res, 413, { error: "内容过大，无法保存。" });
      return;
    }

    materializeHtmlPackage(input.htmlPath);
    const rootReal = realpathSync(input.htmlPath);
    const absolute = resolveInsideRoot(rootReal, relative);
    if (absolute === undefined) {
      sendJson(input.res, 400, { error: "非法文件路径。" });
      return;
    }
    ensureDir(path.dirname(absolute));
    writeFileSync(absolute, content, "utf8");
    sendJson(input.res, 200, { ok: true, id: input.id, path: relative });
    return;
  }

  sendJson(input.res, 405, { error: "不支持的方法。" });
}

function listEditableFiles(rootReal: string): Array<{ path: string; size: number }> {
  const files: Array<{ path: string; size: number }> = [];
  const stack = [rootReal];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    for (const name of readdirSync(current)) {
      if (name === ".git" || name === ".idea" || name === "node_modules") {
        continue;
      }
      const full = path.join(current, name);
      const stat = lstatSync(full);
      if (stat.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!stat.isFile()) {
        continue;
      }
      const ext = path.extname(name).toLowerCase();
      if (!EDITABLE_EXT.has(ext)) {
        continue;
      }
      if (stat.size > MAX_EDIT_BYTES) {
        continue;
      }
      files.push({
        path: path.relative(rootReal, full).split(path.sep).join("/"),
        size: stat.size
      });
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function normalizeEditableRelativePath(raw: string): string | undefined {
  const cleaned = raw
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part !== "" && part !== "." && part !== "..");
  if (cleaned.length === 0) {
    return undefined;
  }
  const relative = cleaned.join("/");
  const ext = path.extname(relative).toLowerCase();
  if (!EDITABLE_EXT.has(ext)) {
    return undefined;
  }
  return relative;
}

function resolveInsideRoot(rootReal: string, relative: string): string | undefined {
  const absolute = path.resolve(rootReal, relative);
  if (!absolute.startsWith(rootReal)) {
    return undefined;
  }
  return absolute;
}

function materializeHtmlPackage(htmlPath: string): void {
  if (!existsSync(htmlPath)) {
    return;
  }
  const stat = lstatSync(htmlPath);
  if (!stat.isSymbolicLink()) {
    return;
  }
  const real = realpathSync(htmlPath);
  const temp = `${htmlPath}.__materialize__`;
  rmSync(temp, { recursive: true, force: true });
  cpSync(real, temp, { recursive: true });
  unlinkSync(htmlPath);
  // rename by copy+rm for cross-device safety
  cpSync(temp, htmlPath, { recursive: true });
  rmSync(temp, { recursive: true, force: true });
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function readBody(req: Connect.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

function sendJson(res: HttpResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
