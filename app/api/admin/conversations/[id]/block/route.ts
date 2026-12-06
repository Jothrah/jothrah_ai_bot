import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { createBlock } from "@/lib/chat-moderation";
import { saveChatMessage } from "@/lib/chat-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** حظر العميل 7 أيام يدوياً، أو فك الحظر (ويمسح تنبيهاته) */
export async function POST(req: NextRequest, props: Params) {
  try {
    const { id } = await props.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false, error: "طلب غير صحيح" }, { status: 400 });
    const body = await req.json().catch(() => ({}));
    const action = body.action === "unblock" ? "unblock" : "block";

    const { data: conv, error } = await supabaseAdmin
      .from("chat_conversations")
      .select("id, visitor_id, status, language, metadata")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!conv) return NextResponse.json({ ok: false, error: "المحادثة غير موجودة" }, { status: 404 });
    const visitorId = String(conv.visitor_id || "");
    const now = new Date().toISOString();

    if (action === "block") {
      // نجيب آخر IP مسجل لنفس المحادثة (من التنبيهات) لو موجود
      const { data: prev } = await supabaseAdmin
        .from("chat_moderation")
        .select("ip_hash")
        .eq("conversation_id", id)
        .not("ip_hash", "is", null)
        .order("created_at", { ascending: false })
        .limit(1);
      const ipHash = String(prev?.[0]?.ip_hash || "");
      const expires = await createBlock({ visitorId, ipHash, conversationId: id, source: "manual", reason: "حظر يدوي من الإدارة" });
      await saveChatMessage({
        conversationId: id,
        senderType: "system",
        message: conv.language === "en"
          ? "This chat has been suspended for 7 days."
          : "تم إيقاف المحادثة لمدة 7 أيام.",
        metadata: { event: "chat_blocked", source: "manual" },
      });
      return NextResponse.json({ ok: true, status: "blocked", blocked_until: expires });
    }

    // فك الحظر: كل حظر وتنبيه فعّال لنفس الزائر أو المحادثة
    const lift = (col: "visitor_id" | "conversation_id", val: string) =>
      supabaseAdmin.from("chat_moderation").update({ lifted_at: now }).is("lifted_at", null).eq(col, val);
    await lift("conversation_id", id);
    if (visitorId) await lift("visitor_id", visitorId);
    const meta = { ...(conv.metadata || {}) } as Record<string, unknown>;
    delete meta.blocked_until;
    await supabaseAdmin.from("chat_conversations").update({ status: "ai", metadata: meta }).eq("id", id);
    return NextResponse.json({ ok: true, status: "ai" });
  } catch (error) {
    console.error("POST admin block error:", error);
    return NextResponse.json({ ok: false, error: "تعذر الحفظ" }, { status: 500 });
  }
}
