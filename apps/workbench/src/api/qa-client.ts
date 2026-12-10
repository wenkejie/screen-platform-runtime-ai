import { resolveApiBaseUrl } from "../api-health";

type Envelope<T> = {
  code: number;
  message: string;
  data: T;
  request_id: string;
};

export type QaRunResult = {
  ok: boolean;
  evaluation_id: string;
  report: Record<string, unknown>;
  screenshot_path?: string | null;
};

export type QaHistoryItem = {
  id: string;
  project_id: string;
  task_id?: string | null;
  score?: number | null;
  screenshot_path?: string | null;
  details: Record<string, unknown>;
  created_at: string;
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

export async function runProjectQa(
  projectId: string,
  options?: { skip_browser?: boolean; run_install?: boolean; run_build?: boolean }
) {
  return request<QaRunResult>(`/api/v1/projects/${projectId}/qa`, {
    method: "POST",
    body: JSON.stringify({
      run_install: options?.run_install ?? true,
      run_build: options?.run_build ?? true,
      skip_browser: options?.skip_browser ?? false
    })
  });
}

export async function listProjectQaResults(projectId: string) {
  return request<QaHistoryItem[]>(`/api/v1/projects/${projectId}/qa/results`);
}
