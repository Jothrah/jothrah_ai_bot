import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { saveChatEvent, saveChatMessage } from "@/lib/chat-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// العميل يلغي طلب المختص ويرجع للمساعد الذكي (متاح فقط قبل أول رد من المختص)

function corsHeaders(origin?: string | null) {
  const rawAllowedOrigins = process.env.ALLOWED_ORIGIN || "https://jothrah.com";
  const allowedOrigins = rawAllowedOrigins.split(",").map((item) => item.trim()).filter(Boolean);
  const allowedOrigin = origin && (allowedOrigins.includes(origin) || /^https:\/\/([a-z0-9-]+\.)?jothrah\.com$/i.test(origin)) ? origin : allowedOrigins[0] || "https://jothrah.com";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
}

export async function OPTIONS(req: NextRequest) {
  return NextResponse.json({}, { headers: corsHeaders(req.headers.get("origin")) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");

  try {
    const body = await req.json().catch(() => ({}));
    const conversationId = String(body.conversation_id || "").trim();
    const visitorId = String(body.visitor_id || "").trim();
    const language = String(body.language || "").toLowerCase().startsWith("en") ? "en" : "ar";

    if (!conversationId || !visitorId) {
      return NextResponse.json(
        { error: "conversation_id and visitor_id are required" },
        { status: 400, headers: corsHeaders(origin) }
      );
    }

    const { data: conversation, error: loadError } = await supabaseAdmin
      .from("chat_conversations")
      .select("*")
      .eq("id", conversationId)
      .maybeSingle();

    if (loadError) throw loadError;

    if (!conversation || conversation.visitor_id !== visitorId) {
      return NextResponse.json(
        { error: "conversation not found" },
        { status: 404, headers: corsHeaders(origin) }
      );
    }

    const requestedAt = Date.parse(String(conversation.human_requested_at || ""));
    const lastHumanAt = Date.parse(String(conversation.last_human_reply_at || ""));
    const specialistReplied = Number.isFinite(lastHumanAt) && (!Number.isFinite(requestedAt) || lastHumanAt >= requestedAt);

    if (conversation.status !== "needs_human" || specialistReplied) {
      return NextResponse.json(
        { ok: false, status: conversation.status, reason: specialistReplied ? "specialist_replied" : "not_waiting" },
        { headers: corsHeaders(origin) }
      );
    }

    const now = new Date().toISOString();
    const customerText = language === "en" ? "You're back with the AI assistant 🤖" : "رجعت للمساعد الذكي 🤖";

    await saveChatMessage({
      conversationId,
      senderType: "system",
      message: customerText,
      metadata: { event: "back_to_ai" }
    });

    await saveChatMessage({
      conversationId,
      senderType: "system",
      message: "ألغى العميل طلب المهندس ورجع للمساعد الذكي.",
      visibleToCustomer: false,
      metadata: { event: "human_request_cancelled_by_customer" }
    });

    const { error: updateError } = await supabaseAdmin
      .from("chat_conversations")
      .update({
        status: "ai",
        needs_human: false,
        human_requested_at: null,
        unread_admin_count: 0,
        last_message: "ألغى العميل طلب المهندس ورجع للمساعد الذكي.",
        last_message_at: now,
        metadata: {
          ...(conversation.metadata || {}),
          human_cancelled_by_customer_at: now
        }
      })
      .eq("id", conversationId);

    if (updateError) throw updateError;

    await saveChatEvent({
      conversationId,
      visitorId,
      eventName: "human_request_cancelled",
      eventData: { by: "customer" }
    });

    return NextResponse.json(
      { ok: true, status: "ai", conversation_id: conversationId },
      { headers: corsHeaders(origin) }
    );
  } catch (error) {
    console.error("POST /api/chat/back-to-ai error:", error);
    return NextResponse.json(
      { error: "Failed to return to AI" },
      { status: 500, headers: corsHeaders(origin) }
    );
  }
}
