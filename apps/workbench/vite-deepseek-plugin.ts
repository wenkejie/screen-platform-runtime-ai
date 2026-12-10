import type { Plugin } from "vite";

interface ChatMessage {
  readonly role: string;
  readonly content: string;
}

/** 单次请求体上限，防止 dev server 被大 payload 打爆。 */
const MAX_BODY_BYTES = 2 * 1024 * 1024;
/** 上游模型调用超时。超时后返回 504，而不是让浏览器永久 pending。 */
const UPSTREAM_TIMEOUT_MS = 45_000;

export function deepseekProxyPlugin(): Plugin {
  return {
    name: "deepseek-proxy",
    configureServer(server) {
      server.middlewares.use("/api/deepseek/chat", (req, res, next) => {
        if (req.method !== "POST") {
          sendJson(res, 405, { error: "只支持 POST。" });
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;
        let aborted = false;

        req.on("data", (chunk: Buffer) => {
          received += chunk.length;
          if (received > MAX_BODY_BYTES) {
            aborted = true;
            sendJson(res, 413, { error: "请求体过大（上限 2MB）。" });
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on("end", () => {
          if (aborted) {
            return;
          }
          void handleChat(Buffer.concat(chunks).toString("utf8"), res).catch((error: unknown) => {
            // 之前这里只回 error.message，`fetch failed` 的真实原因（DNS/证书/超时）
            // 全被吞掉，排查只能靠猜。现在把 cause 打到服务端日志，客户端只给可读信息。
            const detail = describeFetchError(error);
            server.config.logger.warn(`[deepseek-proxy] 代理异常：${detail}`);
            sendJson(res, 502, { error: "上游模型调用失败，请查看 dev server 日志。", detail });
          });
        });

        req.on("error", () => {
          next();
        });
      });
    }
  };
}

async function handleChat(
  bodyText: string,
  res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body: string) => void }
): Promise<void> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (apiKey === undefined || apiKey === "") {
    sendJson(res, 503, { error: "未配置 DEEPSEEK_API_KEY，无法调用模型。" });
    return;
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText) as unknown;
  } catch {
    sendJson(res, 400, { error: "请求体不是合法 JSON。" });
    return;
  }

  const messages = readMessages(body);
  if (messages === undefined) {
    sendJson(res, 400, { error: "请求体缺少 messages。" });
    return;
  }

  const baseUrl = (process.env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com").replace(/\/$/, "");
  const model = process.env.DEEPSEEK_MODEL?.trim() || "deepseek-chat";

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model, temperature: 0.2, messages }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    });
  } catch (error) {
    const detail = describeFetchError(error);
    sendJson(res, 504, {
      error: error instanceof Error && error.name === "TimeoutError"
        ? `上游模型 ${String(UPSTREAM_TIMEOUT_MS / 1000)}s 未响应。`
        : "无法连接 DeepSeek，请检查网络或 DEEPSEEK_BASE_URL。",
      detail
    });
    return;
  }

  const raw = await upstream.text();
  let payload: unknown;
  try {
    payload = JSON.parse(raw) as unknown;
  } catch {
    sendJson(res, 502, { error: `DeepSeek 响应无法解析（HTTP ${String(upstream.status)}）。` });
    return;
  }

  if (!upstream.ok) {
    const message = readUpstreamError(payload) ?? `DeepSeek 调用失败（HTTP ${String(upstream.status)}）。`;
    sendJson(res, upstream.status, { error: message });
    return;
  }

  const content = readAssistantContent(payload);
  if (content === undefined) {
    sendJson(res, 502, { error: "DeepSeek 没有返回助手内容。" });
    return;
  }

  sendJson(res, 200, { content });
}

function sendJson(
  res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body: string) => void },
  statusCode: number,
  payload: unknown
): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

/** 把 undici 的 `TypeError: fetch failed` 拆成可诊断的一行，例如 `ENOTFOUND api.deepseek.com`。 */
function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const cause = (error as { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const code = (cause as { code?: unknown }).code;
    return `${error.message} ← ${typeof code === "string" ? code : cause.name}: ${cause.message}`;
  }
  if (cause !== undefined) {
    return `${error.message} ← ${typeof cause === "string" ? cause : JSON.stringify(cause)}`;
  }
  return error.message;
}

function readMessages(body: unknown): ChatMessage[] | undefined {
  if (typeof body !== "object" || body === null || !("messages" in body)) {
    return undefined;
  }
  const messages = (body as { messages: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return undefined;
  }

  const result: ChatMessage[] = [];
  for (const item of messages) {
    if (typeof item !== "object" || item === null) {
      return undefined;
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (typeof role !== "string" || typeof content !== "string") {
      return undefined;
    }
    result.push({ role, content });
  }
  return result;
}

function readAssistantContent(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("choices" in payload)) {
    return undefined;
  }
  const choices = (payload as { choices: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return undefined;
  }
  const first = choices[0];
  if (typeof first !== "object" || first === null || !("message" in first)) {
    return undefined;
  }
  const message = (first as { message: unknown }).message;
  if (typeof message !== "object" || message === null || !("content" in message)) {
    return undefined;
  }
  const content = (message as { content: unknown }).content;
  return typeof content === "string" && content.trim() !== "" ? content : undefined;
}

function readUpstreamError(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) {
    return undefined;
  }
  const error = (payload as { error: unknown }).error;
  if (typeof error === "string") {
    return error;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    return typeof message === "string" ? message : undefined;
  }
  return undefined;
}
