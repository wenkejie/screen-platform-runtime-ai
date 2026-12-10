import type { ChatMessage } from "@screen-platform/screen-agent";

interface DeepSeekProxyResponse {
  readonly content?: string;
  readonly error?: string;
}

export async function chatViaDeepSeekProxy(messages: readonly ChatMessage[]): Promise<string> {
  const response = await fetch("/api/deepseek/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages })
  });

  let payload: DeepSeekProxyResponse;
  try {
    payload = await response.json() as DeepSeekProxyResponse;
  } catch {
    throw new Error(`DeepSeek 代理返回了无法解析的响应（HTTP ${String(response.status)}）。`);
  }

  if (!response.ok) {
    throw new Error(payload.error ?? `DeepSeek 代理失败（HTTP ${String(response.status)}）。`);
  }

  if (typeof payload.content !== "string" || payload.content.trim() === "") {
    throw new Error(payload.error ?? "DeepSeek 没有返回内容。");
  }

  return payload.content;
}
