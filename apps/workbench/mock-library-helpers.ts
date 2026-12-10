export interface LibraryWritePayload {
  readonly id: string;
  readonly name: string;
  readonly config: Record<string, unknown>;
  readonly description?: string;
  readonly tags?: readonly string[];
}

export function isSafeLibraryId(id: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
}

export function slugifyLibraryId(value: string): string {
  const ascii = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  if (ascii !== "") {
    return ascii;
  }
  return `screen-${Date.now().toString(36)}`;
}

export function normalizeLibraryWritePayload(
  body: unknown,
  fallbackId: string
): LibraryWritePayload | { readonly error: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "请求体必须是对象。" };
  }

  const record = body as Record<string, unknown>;
  const config = "config" in record ? record.config : body;
  if (typeof config !== "object" || config === null) {
    return { error: "缺少 config。" };
  }

  const configRecord = config as Record<string, unknown>;
  if (configRecord.schemaVersion === undefined || configRecord.widgets === undefined) {
    return { error: "config 必须是完整 ScreenConfig（含 schemaVersion、widgets）。" };
  }
  const id = slugifyLibraryId(
    typeof record.id === "string" && record.id.trim() !== ""
      ? record.id
      : typeof configRecord.id === "string"
        ? configRecord.id
        : fallbackId
  );
  if (!isSafeLibraryId(id)) {
    return { error: "id 只能包含小写字母、数字与连字符。" };
  }

  const name =
    typeof record.name === "string" && record.name.trim() !== ""
      ? record.name.trim()
      : typeof configRecord.name === "string" && configRecord.name.trim() !== ""
        ? configRecord.name.trim()
        : id;

  const description =
    typeof record.description === "string" ? record.description.trim() : undefined;
  const tags = Array.isArray(record.tags)
    ? record.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "")
    : undefined;

  return {
    id,
    name,
    config: { ...configRecord, id, name },
    ...(description === undefined || description === "" ? {} : { description }),
    ...(tags === undefined || tags.length === 0 ? {} : { tags })
  };
}

export function matchesLibraryQuery(
  item: {
    readonly id: string;
    readonly name: string;
    readonly description?: string;
    readonly tags?: readonly string[];
  },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") {
    return true;
  }
  const tags = (item.tags ?? []).join(" ");
  const hay = `${item.name} ${item.id} ${item.description ?? ""} ${tags}`.toLowerCase();
  return hay.includes(q);
}
