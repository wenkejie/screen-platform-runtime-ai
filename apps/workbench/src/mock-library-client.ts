export type LibraryKind = "screens" | "templates";
export type LibraryFormat = "screen" | "html";
/** 自建模版（平台 ScreenConfig）vs 外部导入素材（HTML 等，完整导入后续实现） */
export type LibraryOrigin = "internal" | "external";

export interface LibraryItem {
  readonly id: string;
  readonly name: string;
  readonly updatedAt: string;
  readonly path: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly format?: LibraryFormat;
  readonly origin?: LibraryOrigin;
  readonly entry?: string;
  readonly assetBase?: string;
  readonly previewUrl?: string;
}

export function resolveLibraryOrigin(item: Pick<LibraryItem, "origin" | "format">): LibraryOrigin {
  if (item.origin === "internal" || item.origin === "external") {
    return item.origin;
  }
  return item.format === "html" ? "external" : "internal";
}

export interface LibraryWriteInput {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly config: unknown;
}

export interface LibraryReadResult {
  readonly id: string;
  readonly format: LibraryFormat;
  readonly name?: string;
  readonly config?: unknown;
  readonly previewUrl?: string;
  readonly assetBase?: string;
  readonly entry?: string;
  readonly item?: LibraryItem | null;
}

function basePath(kind: LibraryKind): string {
  return kind === "templates" ? "/api/mock-templates" : "/api/mock-screens";
}

const fetchOpts: RequestInit = { cache: "no-store" };

export async function listLibraryItems(kind: LibraryKind): Promise<readonly LibraryItem[]> {
  const response = await fetch(basePath(kind), fetchOpts);
  const payload = await readJson(response) as { items?: LibraryItem[]; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? `加载${kind === "templates" ? "模版" : "快照"}列表失败`);
  }
  return payload.items ?? [];
}

export async function readLibraryItem(kind: LibraryKind, id: string): Promise<LibraryReadResult> {
  const response = await fetch(`${basePath(kind)}/${encodeURIComponent(id)}`, fetchOpts);
  const payload = await readJson(response) as LibraryReadResult & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "读取失败");
  }
  return {
    id: payload.id ?? id,
    format: payload.format ?? "screen",
    ...(payload.name === undefined ? {} : { name: payload.name }),
    ...(payload.config === undefined ? {} : { config: payload.config }),
    ...(payload.previewUrl === undefined ? {} : { previewUrl: payload.previewUrl }),
    ...(payload.assetBase === undefined ? {} : { assetBase: payload.assetBase }),
    ...(payload.entry === undefined ? {} : { entry: payload.entry }),
    ...(payload.item === undefined ? {} : { item: payload.item })
  };
}

export async function writeLibraryItem(
  kind: LibraryKind,
  input: LibraryWriteInput
): Promise<{ readonly id: string; readonly path: string }> {
  const id = input.id ?? "screen";
  const response = await fetch(`${basePath(kind)}/${encodeURIComponent(id)}`, {
    ...fetchOpts,
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });
  const payload = await readJson(response) as { id?: string; path?: string; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "保存失败");
  }
  return { id: payload.id ?? id, path: payload.path ?? "" };
}

export async function patchLibraryItemMeta(
  kind: LibraryKind,
  id: string,
  input: { readonly name: string; readonly description: string; readonly tags: readonly string[] }
): Promise<void> {
  const response = await fetch(`${basePath(kind)}/${encodeURIComponent(id)}`, {
    ...fetchOpts,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "更新元数据失败");
  }
}

export async function deleteLibraryItem(kind: LibraryKind, id: string): Promise<void> {
  const response = await fetch(`${basePath(kind)}/${encodeURIComponent(id)}`, {
    ...fetchOpts,
    method: "DELETE"
  });
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "删除失败");
  }
}

export interface HtmlSourceFileInfo {
  readonly path: string;
  readonly size: number;
}

export async function listHtmlTemplateFiles(
  id: string
): Promise<{ readonly entry: string; readonly files: readonly HtmlSourceFileInfo[] }> {
  const response = await fetch(`${basePath("templates")}/${encodeURIComponent(id)}/files`, fetchOpts);
  const payload = await readJson(response) as {
    entry?: string;
    files?: HtmlSourceFileInfo[];
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error ?? "加载模版源码列表失败");
  }
  return {
    entry: payload.entry ?? "index.html",
    files: payload.files ?? []
  };
}

export async function readHtmlTemplateFile(
  id: string,
  filePath: string
): Promise<{ readonly path: string; readonly content: string }> {
  const response = await fetch(
    `${basePath("templates")}/${encodeURIComponent(id)}/files/${filePath
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/")}`,
    fetchOpts
  );
  const payload = await readJson(response) as { path?: string; content?: string; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "读取模版源码失败");
  }
  return {
    path: payload.path ?? filePath,
    content: payload.content ?? ""
  };
}

export async function writeHtmlTemplateFile(
  id: string,
  filePath: string,
  content: string
): Promise<void> {
  const response = await fetch(
    `${basePath("templates")}/${encodeURIComponent(id)}/files/${filePath
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/")}`,
    {
      ...fetchOpts,
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content })
    }
  );
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "保存模版源码失败");
  }
}

export async function readTemplateModules(id: string): Promise<unknown> {
  const response = await fetch(
    `${basePath("templates")}/${encodeURIComponent(id)}/modules`,
    fetchOpts
  );
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "读取模块清单失败");
  }
  return payload;
}

export async function writeTemplateModules(id: string, doc: unknown): Promise<unknown> {
  const response = await fetch(
    `${basePath("templates")}/${encodeURIComponent(id)}/modules`,
    {
      ...fetchOpts,
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc)
    }
  );
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "保存模块清单失败");
  }
  return payload;
}

export async function discoverTemplateModules(id: string): Promise<unknown> {
  const response = await fetch(
    `${basePath("templates")}/${encodeURIComponent(id)}/modules/discover`,
    {
      ...fetchOpts,
      method: "POST"
    }
  );
  const payload = await readJson(response) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "扫描模块失败");
  }
  return payload;
}

export function suggestLibraryId(value: string): string {
  const ascii = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return ascii === "" ? `screen-${Date.now().toString(36)}` : ascii;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}
