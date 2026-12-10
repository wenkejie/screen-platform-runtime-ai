import { resolveApiBaseUrl } from "../api-health";

type Envelope<T> = {
  code: number;
  message: string;
  data: T;
  request_id: string;
};

export type ComponentInfo = {
  id: string;
  name: string;
  type: string;
  file: string;
  symbol: string;
};

export type ModifyResult = {
  ok: boolean;
  changed_files: string[];
  diff_summary: string;
  before_sha: string;
  after_sha: string;
  backup_path?: string | null;
  intent: Record<string, unknown>;
  version?: number | null;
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

export async function listComponents(projectId: string) {
  return request<ComponentInfo[]>(`/api/v1/projects/${projectId}/components`);
}

export async function modifyProject(
  projectId: string,
  input: { instruction: string; component_id: string }
) {
  return request<ModifyResult>(`/api/v1/projects/${projectId}/modify`, {
    method: "POST",
    body: JSON.stringify({
      instruction: input.instruction,
      target: { component_id: input.component_id },
      constraints: {
        preserve_layout: true,
        preserve_other_components: true
      }
    })
  });
}

export async function rollbackProject(projectId: string) {
  return request<{
    ok: boolean;
    restored_from: string;
    changed_files: string[];
  }>(`/api/v1/projects/${projectId}/rollback`, { method: "POST" });
}
