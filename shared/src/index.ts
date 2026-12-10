export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readRecordRows(value: unknown): readonly Record<string, unknown>[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const rows: Record<string, unknown>[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      return undefined;
    }
    rows.push(item);
  }

  return rows;
}
