/* ───────── Claude (Anthropic) لرد البوت ─────────
 * يشتغل فقط إذا ANTHROPIC_API_KEY موجود في إعدادات Vercel؛ غير كذا البوت يكمل على OpenAI مثل قبل.
 * الرد يرجع JSON بنفس شكل OpenAI (مخرجات منظمة بنفس الـ schema)، فباقي الكود ما يتغير.
 * البث: نرسل أجزاء الـ JSON أول بأول مثل OpenAI، فالويدجت يعرض الرد وهو يُكتب. */

type ChatPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: string;
  content: string | ChatPart[] | unknown;
};

type ClaudeBlock =
  | { type: "text"; text: string; cache_control?: { type: "ephemeral" } }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

const API_URL = "https://api.anthropic.com/v1/messages";

export function claudeEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function claudeModel() {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

function toBlocks(content: ChatMessage["content"]): ClaudeBlock[] {
  if (typeof content === "string") return content.trim() ? [{ type: "text", text: content }] : [];
  if (!Array.isArray(content)) return [];
  const out: ClaudeBlock[] = [];
  for (const part of content as ChatPart[]) {
    if (part?.type === "text" && part.text) out.push({ type: "text", text: part.text });
    if (part?.type === "image_url" && part.image_url?.url) {
      const m = /^data:([^;]+);base64,([\s\S]+)$/.exec(part.image_url.url);
      if (m) out.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
    }
  }
  return out;
}

/** يشيل القيود اللي ما تدعمها المخرجات المنظمة (maxItems وغيرها) ويتأكد إن additionalProperties = false. */
function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeSchema);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (["maxItems", "minItems", "minimum", "maximum", "minLength", "maxLength", "strict"].includes(k)) continue;
    out[k] = sanitizeSchema(v);
  }
  if (out.type === "object" && out.additionalProperties === undefined) out.additionalProperties = false;
  return out;
}

function buildBody(params: {
  messages: ChatMessage[];
  schema: Record<string, unknown>;
  name: string;
  maxTokens: number;
  temperature?: number;
  stream?: boolean;
}) {
  // رسائل النظام ← system؛ نعلّم أكبر رسالة نظام ثابتة (كتالوج المنتجات) للتخزين المؤقت حتى تنحسب أرخص
  const systemTexts = params.messages
    .filter((m) => m.role === "system")
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .filter((t) => t.trim());
  const system: ClaudeBlock[] = systemTexts.map((text) => ({ type: "text", text }));
  if (system.length >= 2) {
    (system[1] as { cache_control?: { type: "ephemeral" } }).cache_control = { type: "ephemeral" };
  } else if (system.length === 1) {
    (system[0] as { cache_control?: { type: "ephemeral" } }).cache_control = { type: "ephemeral" };
  }

  const userBlocks = params.messages
    .filter((m) => m.role !== "system")
    .flatMap((m) => toBlocks(m.content));

  return {
    model: claudeModel(),
    max_tokens: params.maxTokens,
    // ملاحظة: نماذج Claude الحديثة ترفض temperature، فما نرسله
    ...(system.length ? { system } : {}),
    messages: [{ role: "user", content: userBlocks.length ? userBlocks : [{ type: "text", text: "-" }] }],
    // مخرجات منظمة رسمية (JSON مطابق للـ schema) — النماذج الحديثة ما تدعم إجبار أداة
    output_config: { format: { type: "json_schema", schema: sanitizeSchema(params.schema) } },
    ...(params.stream ? { stream: true } : {}),
  };
}

async function post(body: unknown, signal?: AbortSignal) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY || "",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Claude HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return res;
}

/** رد كامل (بدون بث) — يرجع نص JSON. */
export async function claudeJson(params: {
  messages: ChatMessage[];
  schema: Record<string, unknown>;
  name: string;
  maxTokens: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), params.timeoutMs || 45000);
  try {
    const res = await post(buildBody(params), ctrl.signal);
    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }>; stop_reason?: string };
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text || "").join("");
    if (!text.trim()) throw new Error(`Claude returned no text (stop_reason: ${data.stop_reason || "?"})`);
    JSON.parse(text); // يتأكد إنه JSON سليم، وإلا نرجع لـ OpenAI
    return text;
  } finally {
    clearTimeout(t);
  }
}

/** رد مبثوث — يعطي أجزاء نص JSON أول بأول. */
export async function* claudeJsonStream(params: {
  messages: ChatMessage[];
  schema: Record<string, unknown>;
  name: string;
  maxTokens: number;
  temperature?: number;
}): AsyncGenerator<string> {
  const res = await post(buildBody({ ...params, stream: true }));
  if (!res.body) throw new Error("Claude stream has no body");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buf.indexOf("\n\n")) >= 0) {
      const event = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      for (const line of event.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        let j: { type?: string; delta?: { type?: string; text?: string }; error?: { message?: string } };
        try {
          j = JSON.parse(payload);
        } catch {
          continue;
        }
        if (j.type === "error") throw new Error(`Claude stream error: ${j.error?.message || "unknown"}`);
        if (j.type === "content_block_delta" && j.delta?.type === "text_delta" && j.delta.text) {
          yield j.delta.text;
        }
      }
    }
  }
}
