export type HealthPayload = {
  status: "ok" | "degraded" | string;
  postgres: "ok" | "error" | string;
  redis: "ok" | "error" | string;
  version: string;
};

export type ApiHealthState =
  | { kind: "loading" }
  | { kind: "offline"; message: string }
  | { kind: "ready"; payload: HealthPayload };

const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export function resolveApiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  if (typeof fromEnv === "string" && fromEnv.trim() !== "") {
    return fromEnv.replace(/\/$/, "");
  }
  return DEFAULT_API_BASE;
}

export async function fetchApiHealth(signal?: AbortSignal): Promise<ApiHealthState> {
  const base = resolveApiBaseUrl();
  try {
    const init: RequestInit = {
      method: "GET",
      headers: { Accept: "application/json" }
    };
    if (signal) {
      init.signal = signal;
    }
    const response = await fetch(`${base}/health`, init);
    const payload = (await response.json()) as HealthPayload;
    return { kind: "ready", payload };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unreachable";
    return { kind: "offline", message };
  }
}
