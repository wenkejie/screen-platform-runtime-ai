export const PROTOCOL_DIAGNOSTIC_CODES = [
  "SCHEMA_INVALID",
  "SCHEMA_VERSION_UNSUPPORTED",
  "SIZE_INVALID",
  "DUPLICATE_ID",
  "DATASOURCE_REF_MISSING",
  "DATASOURCE_TYPE_UNKNOWN",
  "WIDGET_TYPE_UNKNOWN"
] as const;

export type ProtocolDiagnosticCode = (typeof PROTOCOL_DIAGNOSTIC_CODES)[number];

export interface ProtocolDiagnostic {
  readonly code: ProtocolDiagnosticCode;
  readonly path: string;
  readonly message: string;
}

export function formatDiagnosticPath(path: readonly (string | number)[]): string {
  if (path.length === 0) {
    return "$";
  }

  let formatted = "";
  for (const segment of path) {
    if (typeof segment === "number") {
      formatted += `[${String(segment)}]`;
      continue;
    }

    formatted = formatted.length === 0 ? segment : `${formatted}.${segment}`;
  }

  return formatted;
}
