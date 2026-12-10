import { resolveApiBaseUrl } from "../api-health";

type Envelope<T> = {
  code: number;
  message: string;
  data: T;
  request_id: string;
};

export type GenerationTask = {
  id: string;
  project_id: string;
  status: string;
  progress: number;
  source_mode: string;
  workspace_path?: string | null;
  error?: string | null;
  awaiting_approval: boolean;
  repair_count: number;
  runs: Record<string, unknown>;
  events: Array<{ id: number; event: string; data: Record<string, unknown> }>;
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

export async function createGenerationTask(input: {
  project_id: string;
  text: string;
  source_mode?: "text" | "screenshot" | "screenshot_and_text";
}) {
  return request<GenerationTask>("/api/v1/generation/tasks", {
    method: "POST",
    body: JSON.stringify({
      project_id: input.project_id,
      source_mode: input.source_mode ?? "text",
      text: input.text
    })
  });
}

export async function getGenerationTask(taskId: string) {
  return request<GenerationTask>(`/api/v1/generation/tasks/${taskId}`);
}

export async function approveGenerationTask(taskId: string, approve = true) {
  return request<GenerationTask>(`/api/v1/generation/tasks/${taskId}/approve`, {
    method: "POST",
    body: JSON.stringify({ approve })
  });
}

export async function cancelGenerationTask(taskId: string) {
  return request<GenerationTask>(`/api/v1/generation/tasks/${taskId}/cancel`, {
    method: "POST"
  });
}

export function generationEventsUrl(taskId: string): string {
  return `${resolveApiBaseUrl()}/api/v1/tasks/${taskId}/events`;
}
