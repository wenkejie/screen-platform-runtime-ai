import { resolveApiBaseUrl } from "../api-health";

type Envelope<T> = {
  code: number;
  message: string;
  data: T;
  request_id: string;
};

export type ProjectVersion = {
  id: string;
  project_id: string;
  version: number;
  git_commit?: string | null;
  description?: string | null;
  created_at: string;
};

export type CheckpointResult = {
  id: string;
  project_id: string;
  version: number;
  git_commit?: string | null;
  description?: string | null;
  created_at: string;
};

export type ExportResult = {
  export_path: string;
  filename: string;
  size_bytes: number;
  files_count: number;
  version: number;
  sha?: string | null;
  download_path: string;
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

export async function listVersions(projectId: string) {
  return request<ProjectVersion[]>(`/api/v1/projects/${projectId}/versions`);
}

export async function createCheckpoint(projectId: string, note?: string) {
  return request<CheckpointResult>(`/api/v1/projects/${projectId}/checkpoints`, {
    method: "POST",
    body: JSON.stringify({ note: note || "manual checkpoint" })
  });
}

export async function restoreVersion(projectId: string, version: number) {
  return request<{ version: number; restored_from: string; workspace_path: string }>(
    `/api/v1/projects/${projectId}/versions/${version}/restore`,
    { method: "POST" }
  );
}

export async function exportProject(projectId: string) {
  return request<ExportResult>(`/api/v1/projects/${projectId}/export`, {
    method: "POST",
    body: JSON.stringify({ run_verify: false, include_qa_report: true })
  });
}

export function exportDownloadUrl(projectId: string, filename: string): string {
  return `${resolveApiBaseUrl()}/api/v1/projects/${projectId}/export/download?name=${encodeURIComponent(filename)}`;
}
