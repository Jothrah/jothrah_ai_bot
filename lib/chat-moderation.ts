import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * حماية الدردشة من الألفاظ البذيئة:
 * المرة الأولى والثانية تنبيه، والثالثة حظر 7 أيام (بمعرّف المتصفح + IP).
 * الرسائل المخالفة ما ترسل إشعار للإدارة.
 */

export const BLOCK_DAYS = 7;
export const WARNINGS_BEFORE_BLOCK = 2;
const STRIKE_WINDOW_MS = BLOCK_DAYS * 24 * 3600 * 1000;

type Lang = "ar" | "en";

export const MOD_TEXT = {
  warn1: {
    ar: "نرجو الالتزام بأسلوب محترم. هذي المحادثة مخصصة لاستفسارات الزراعة ومكافحة الآفات ومنتجات جذرة. (تنبيه 1 من 2)",
    en: "Please keep it respectful. This chat is for farming, pest control and Jothrah product questions. (Warning 1 of 2)",
  },
  warn2: {
    ar: "تنبيه أخير: تكرار الألفاظ غير اللائقة يوقف المحادثة لمدة 7 أيام. (تنبيه 2 من 2)",
    en: "Final warning: using inappropriate language again will suspend this chat for 7 days. (Warning 2 of 2)",
  },
  blocked: {
    ar: "تم إيقاف المحادثة لمدة 7 أيام بسبب تكرار ألفاظ غير لائقة.",
    en: "This chat has been suspended for 7 days due to repeated inappropriate language.",
  },
};

/* ---------------- الكشف ---------------- */

function normalizeAr(input: string) {
  return String(input || "")
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // تشكيل وتطويل
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/(\p{L})\1{2,}/gu, "$1") // كسسس → كس
    .replace(/\s+/g, " ")
    .trim();
}

// كلمات بذيئة صريحة (بعد التوحيد). تطابق الكلمة كاملة فقط، مع لواحق الضمائر.
const AR_ROOTS = [
  "كس", "كسمك", "كسختك", "كسامك", "زب", "زبي", "طيز", "طيزك", "ناقب", "ناقبك", "بواسير",
  "نيك", "انيك", "ينيك", "نايك", "نيكه", "منيوك", "منيوكه", "منيك", "متناك", "متناكه",
  "شرموط", "شرموطه", "شراميط", "قحبه", "قحاب", "عاهر", "عاهره", "ديوث", "ديوس",
  "لوطي", "عرص", "معرص", "مخنث", "خرا", "خره", "يلعن", "زق",
];
const AR_SUFFIXES = ["", "ك", "ه", "ها", "كم", "ي", "هم", "كي"];
const AR_PREFIXES = ["", "و", "يا", "ال", "وال", "يال"];
const AR_SET = new Set<string>();
for (const r of AR_ROOTS) for (const s of AR_SUFFIXES) AR_SET.add(r + s);

// شتائم تعتبر مخالفة فقط إذا كانت موجهة (يا/انت + الكلمة)
const AR_DIRECTED =
  /(^|\s)(يا|انت|انتي|انتم|يابن|ياولد|يابنت)\s*(حمار|كلب|حيوان|تيس|غبي|حقير|وسخ|زباله|خنزير|جزمه|بقره|حماره|كلبه|خايس|حيوانه|ابن الكلب|ولد الكلب|بن الكلب)(\s|$)/;

const EN_RE =
  /\b(f+u+c+k\w*|f+u+k+(ing|er)?|sh[i1]t(s|ty|head)?|b[i1]tch(es|y)?|a+ss+holes?|dick(s|head)?|puss(y|ies)|cunts?|motherf\w*|bastards?|whores?|sluts?|fag(s|got|gots)?|n[i1]gg(a|er)s?|wankers?|cock(s|sucker)?)\b/i;

export function matchesBadWords(message: string) {
  const text = String(message || "");
  if (!text.trim()) return false;
  if (EN_RE.test(text)) return true;
  const norm = normalizeAr(text);
  if (AR_DIRECTED.test(norm)) return true;
  for (const tok of norm.split(" ")) {
    if (!tok) continue;
    for (const p of AR_PREFIXES) {
      if (p && !tok.startsWith(p)) continue;
      const rest = tok.slice(p.length);
      if (rest && AR_SET.has(rest)) return true;
    }
  }
  return false;
}

/** فحص مجاني من OpenAI (moderations) للتحرش والكلام الجنسي والكراهية. لو تعطل ما يوقف الدردشة. */
async function openAiFlags(message: string) {
  const key = process.env.OPENAI_API_KEY;
  if (!key || !message.trim()) return false;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: "omni-moderation-latest", input: message.slice(0, 2000) }),
      signal: ctrl.signal,
    }).finally(() => clearTimeout(t));
    if (!res.ok) return false;
    const j = await res.json();
    const s = (j?.results?.[0]?.category_scores || {}) as Record<string, number>;
    const hit = (k: string, min: number) => Number(s[k] || 0) >= min;
    // العنف مستبعد عمداً (أسئلة قتل الحشرات والفئران طبيعية)
    return (
      hit("sexual", 0.6) ||
      hit("sexual/minors", 0.3) ||
      hit("harassment", 0.7) ||
      hit("harassment/threatening", 0.6) ||
      hit("hate", 0.6) ||
      hit("hate/threatening", 0.5)
    );
  } catch {
    return false;
  }
}

export async function isAbusiveMessage(message: string) {
  const text = String(message || "").trim();
  if (!text) return false;
  if (matchesBadWords(text)) return true;
  return openAiFlags(text);
}

/* ---------------- الهوية ---------------- */

export function clientIp(req: Request) {
  const h = req.headers;
  return (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
}

export async function hashChatIp(ip: string) {
  if (!ip) return "";
  const data = new TextEncoder().encode(`jothrah-chat:${ip}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/* ---------------- الحظر والتنبيهات ---------------- */

export type ModerationRow = {
  id: string;
  created_at: string;
  visitor_id: string | null;
  ip_hash: string | null;
  conversation_id: string | null;
  kind: "warn" | "block";
  source: "auto" | "manual";
  reason: string | null;
  message: string | null;
  expires_at: string | null;
  lifted_at: string | null;
};

export async function findActiveBlock(visitorId: string, ipHash: string) {
  const now = new Date().toISOString();
  const base = () =>
    supabaseAdmin
      .from("chat_moderation")
      .select("*")
      .eq("kind", "block")
      .is("lifted_at", null)
      .gt("expires_at", now)
      .order("created_at", { ascending: false })
      .limit(1);
  const queries = [];
  if (visitorId) queries.push(base().eq("visitor_id", visitorId));
  if (ipHash) queries.push(base().eq("ip_hash", ipHash));
  if (!queries.length) return null;
  try {
    const results = await Promise.all(queries);
    for (const r of results) if (r.data?.length) return r.data[0] as ModerationRow;
  } catch (e) {
    console.error("block lookup failed", e);
  }
  return null;
}

async function countRecentWarnings(visitorId: string, ipHash: string) {
  const since = new Date(Date.now() - STRIKE_WINDOW_MS).toISOString();
  const ids = new Set<string>();
  const base = () =>
    supabaseAdmin.from("chat_moderation").select("id").eq("kind", "warn").is("lifted_at", null).gte("created_at", since).limit(20);
  const queries = [];
  if (visitorId) queries.push(base().eq("visitor_id", visitorId));
  if (ipHash) queries.push(base().eq("ip_hash", ipHash));
  const results = await Promise.all(queries);
  for (const r of results) for (const row of r.data || []) ids.add(String((row as { id: string }).id));
  return ids.size;
}

/** يسجل مخالفة ويرجع: warn1 أو warn2 أو blocked */
export async function recordStrike(params: {
  visitorId: string;
  ipHash: string;
  conversationId: string;
  message: string;
}): Promise<"warn1" | "warn2" | "blocked"> {
  const prior = await countRecentWarnings(params.visitorId, params.ipHash);
  const sample = String(params.message || "").slice(0, 500);
  if (prior < WARNINGS_BEFORE_BLOCK) {
    await supabaseAdmin.from("chat_moderation").insert({
      visitor_id: params.visitorId || null,
      ip_hash: params.ipHash || null,
      conversation_id: params.conversationId,
      kind: "warn",
      source: "auto",
      reason: "ألفاظ غير لائقة",
      message: sample,
    });
    return prior === 0 ? "warn1" : "warn2";
  }
  await createBlock({
    visitorId: params.visitorId,
    ipHash: params.ipHash,
    conversationId: params.conversationId,
    source: "auto",
    reason: "تكرار ألفاظ غير لائقة (3 مرات)",
    message: sample,
  });
  return "blocked";
}

export async function createBlock(params: {
  visitorId: string;
  ipHash: string;
  conversationId: string;
  source: "auto" | "manual";
  reason: string;
  message?: string;
}) {
  const expires = new Date(Date.now() + STRIKE_WINDOW_MS).toISOString();
  const { error } = await supabaseAdmin.from("chat_moderation").insert({
    visitor_id: params.visitorId || null,
    ip_hash: params.ipHash || null,
    conversation_id: params.conversationId,
    kind: "block",
    source: params.source,
    reason: params.reason,
    message: params.message || null,
    expires_at: expires,
  });
  if (error) throw error;
  const { data: conv } = await supabaseAdmin.from("chat_conversations").select("metadata").eq("id", params.conversationId).maybeSingle();
  await supabaseAdmin
    .from("chat_conversations")
    .update({ status: "blocked", needs_human: false, metadata: { ...((conv?.metadata as object) || {}), blocked_until: expires } })
    .eq("id", params.conversationId);
  return expires;
}

export function modText(key: keyof typeof MOD_TEXT, lang: Lang) {
  return MOD_TEXT[key][lang === "en" ? "en" : "ar"];
}
