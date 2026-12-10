import { resolveApiBaseUrl } from "../api-health";

export type ScreenSchemaRecord = {
  id: string;
  project_id: string;
  version: number;
  source_type: string;
  schema_json: Record<string, unknown>;
  created_at: string;
};

type Envelope<T> = {
  code: number;
  message: string;
  data: T;
  request_id: string;
};

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  const base = resolveApiBaseUrl();
  try {
    const response = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {})
      }
    });
    const body = (await response.json()) as Envelope<T>;
    if (!response.ok || body.code !== 0) {
      return { ok: false, message: body.message || `HTTP ${response.status}` };
    }
    return { ok: true, data: body.data };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "API unreachable"
    };
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export async function ensureApiProjectId(
  mockOrRealId: string,
  name: string
): Promise<{ ok: true; projectId: string } | { ok: false; message: string }> {
  if (isUuid(mockOrRealId)) {
    return { ok: true, projectId: mockOrRealId };
  }
  const storageKey = `screenagent.apiProject.${mockOrRealId}`;
  const cached = sessionStorage.getItem(storageKey);
  if (cached && isUuid(cached)) {
    return { ok: true, projectId: cached };
  }
  const created = await request<{ id: string }>("/api/v1/projects", {
    method: "POST",
    body: JSON.stringify({
      name: name || mockOrRealId,
      description: `Linked from workbench mock project ${mockOrRealId}`
    })
  });
  if (!created.ok) {
    return created;
  }
  sessionStorage.setItem(storageKey, created.data.id);
  return { ok: true, projectId: created.data.id };
}

export async function listProjectScreens(projectId: string) {
  return request<ScreenSchemaRecord[]>(`/api/v1/projects/${projectId}/screens`);
}

export async function generateFromText(projectId: string, text: string) {
  return request<ScreenSchemaRecord>("/api/v1/screens/requirements", {
    method: "POST",
    body: JSON.stringify({
      project_id: projectId,
      text,
      canvas: { width: 1920, height: 1080 }
    })
  });
}

export async function confirmScreenSchema(schemaId: string) {
  return request<ScreenSchemaRecord>(`/api/v1/screens/${schemaId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ confirm: true })
  });
}

export async function validateScreenSchema(schemaId: string) {
  return request<{
    ok: boolean;
    errors: Array<{ path: string; message: string }>;
  }>(`/api/v1/screens/${schemaId}/validate`, { method: "POST" });
}
