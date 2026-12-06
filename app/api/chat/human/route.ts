import { NextRequest, NextResponse } from "next/server";
import { clientIp, findActiveBlock, hashChatIp, isAbusiveMessage, modText } from "@/lib/chat-moderation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { saveChatEvent, saveChatMessage, upsertConversation } from "@/lib/chat-store";
import { sendAdminPushNotification } from "@/lib/admin-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Language = "ar" | "en";


function trimPushText(value: unknown, max = 120) {
  const text = String(value || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function getPushCustomerLabel(...values: unknown[]) {
  for (const value of values) {
    const text = trimPushText(value, 60);
    if (text) return text;
  }

  return "زائر بدون اسم";
}

async function notifyAdminHumanRequest(params: {
  conversationId: string;
  message: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}) {
  try {
    const customerLabel = getPushCustomerLabel(
      params.customerName,
      params.customerPhone,
      params.customerEmail,
    );

    await sendAdminPushNotification({
      title: "طلب مختص جديد في جذرة",
      body: `${customerLabel}: ${trimPushText(params.message, 110) || "العميل طلب مختص داخل الدردشة."}`,
      url: `/admin/conversations?id=${encodeURIComponent(params.conversationId)}`,
    });
  } catch (error) {
    console.error("Admin human push notification failed:", error);
  }
}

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

function normalizeLanguage(value: unknown): Language {
  return String(value || "").toLowerCase().startsWith("en") ? "en" : "ar";
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");

  try {
    const body = await req.json();
    const visitorId = String(body.visitor_id || body.visitorId || "").trim();
    const language = normalizeLanguage(body.language);

    // المحظور ما يقدر يطلب مختص ولا يوصل إشعار للإدارة
    const blocked = await findActiveBlock(visitorId, await hashChatIp(clientIp(req)));
    if (blocked) {
      return NextResponse.json(
        { mode: "blocked", status: "blocked", conversation_id: blocked.conversation_id, saved: false, language, summary: modText("blocked", language) },
        { headers: corsHeaders(origin) },
      );
    }
    const message = String(body.message || "طلب تواصل مع مختص").trim();
    const pageUrl = String(body.page_url || body.pageUrl || "").trim();
    const customerName = String(body.customer_name || body.customerName || "").trim();
    const customerPhone = String(body.customer_phone || body.customerPhone || "").trim();
    const customerEmail = String(body.customer_email || body.customerEmail || "").trim();
    const rawLocation = body.location && typeof body.location === "object" ? body.location : null;
    const lat = Number(rawLocation?.lat);
    const lng = Number(rawLocation?.lng);
    const location =
      Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
        ? {
            lat: Math.round(lat * 1e5) / 1e5,
            lng: Math.round(lng * 1e5) / 1e5,
            accuracy: Math.round(Number(rawLocation?.accuracy) || 0),
            at: new Date().toISOString(),
          }
        : null;

    if (!visitorId) {
      return NextResponse.json(
        { error: "visitor_id is required" },
        { status: 400, headers: corsHeaders(origin) }
      );
    }

    const conversation = await upsertConversation({
      visitorId,
      language,
      message,
      pageUrl,
      userAgent: req.headers.get("user-agent") || "",
      needsHuman: true,
      customerName,
      customerPhone,
      customerEmail,
      metadata: {
        humanRequestedFrom: "client_button",
        ...(location ? { location } : {})
      }
    });

    await saveChatMessage({
      conversationId: conversation.id,
      senderType: "system",
      message: language === "ar" ? "تم طلب مختص جذرة." : "Jothrah specialist requested.",
      metadata: { event: "human_requested" }
    });

    const contactLines = [
      customerName ? `👤 الاسم: ${customerName}` : "",
      customerPhone ? `📱 الجوال: ${customerPhone}` : "",
      customerEmail ? `✉️ البريد: ${customerEmail}` : "",
      location ? `📍 الموقع: https://maps.google.com/?q=${location.lat},${location.lng}` : "",
      message && message !== "طلب تواصل مع مختص" ? `📝 الطلب: ${message}` : "",
    ].filter(Boolean);

    if (contactLines.length) {
      await saveChatMessage({
        conversationId: conversation.id,
        senderType: "system",
        message: `بيانات العميل للتواصل:\n${contactLines.join("\n")}`,
        visibleToCustomer: false,
        metadata: { event: "customer_contact_card", location }
      });
    }

    await saveChatEvent({
      conversationId: conversation.id,
      visitorId,
      eventName: "human_support_requested",
      eventData: { source: "client_button" }
    });

    await supabaseAdmin
      .from("chat_conversations")
      .update({
        status: "needs_human",
        needs_human: true,
        human_requested_at: new Date().toISOString()
      })
      .eq("id", conversation.id);

    if (!(await isAbusiveMessage(`${message} ${customerName}`))) await notifyAdminHumanRequest({
      conversationId: conversation.id,
      message,
      customerName,
      customerPhone,
      customerEmail,
    });

    return NextResponse.json(
      {
        mode: "human_waiting",
        status: "needs_human",
        conversation_id: conversation.id,
        summary:
          language === "ar"
            ? "تم تحويل المحادثة إلى مختص جذرة. يرجى الانتظار حتى يتم الرد عليك داخل هذه الدردشة."
            : "The conversation has been transferred to a Jothrah specialist. Please wait for a reply inside this chat."
      },
      { headers: corsHeaders(origin) }
    );
  } catch (error) {
    console.error("POST /api/chat/human error:", error);
    return NextResponse.json(
      { error: "Failed to request human support" },
      { status: 500, headers: corsHeaders(origin) }
    );
  }
}
