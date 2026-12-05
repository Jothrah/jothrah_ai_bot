import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sendAdminPushNotification } from "@/lib/admin-push";
import { buildQuote, makeQuoteRef, normalizeSaudiPhone, quoteCors, quoteSubmitSchema } from "@/lib/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: quoteCors(req.headers.get("origin")) });
}

async function hashIp(ip: string) {
  const data = new TextEncoder().encode(`jothrah-quote:${ip}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/** إرسال طلب عرض سعر من العميل: يحفظ الطلب ويرسل تنبيه للإدارة */
export async function POST(req: NextRequest) {
  const headers = quoteCors(req.headers.get("origin"));
  const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers });
  try {
    const body = await req.json().catch(() => null);
    const parsed = quoteSubmitSchema.safeParse(body);
    if (!parsed.success) return fail("invalid", 400);
    const input = parsed.data;
    if (input.website) return NextResponse.json({ ok: true, ref: "Q-0" }, { headers });

    const phone = normalizeSaudiPhone(input.phone);
    if (!phone) return fail("phone", 400);

    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    const ipHash = await hashIp(ip);
    const since = new Date(Date.now() - 3600 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("quote_requests")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since)
      .or(`ip_hash.eq.${ipHash},customer_phone.eq.${phone}`);
    if ((count || 0) >= 5) return fail("rate", 429);

    const q = await buildQuote(input.items, input.lang);
    if (!q.lines.length) return fail("empty", 400);

    let ref = makeQuoteRef();
    let inserted: { id: string; ref: string } | null = null;
    for (let attempt = 0; attempt < 3 && !inserted; attempt++) {
      const { data, error } = await supabaseAdmin
        .from("quote_requests")
        .insert({
          ref,
          status: "new",
          customer_name: input.name,
          customer_phone: phone,
          city: input.city,
          notes: input.notes || null,
          lang: input.lang,
          items: q.lines,
          subtotal: q.subtotal,
          total: q.total,
          saving: q.saving,
          source: input.source || null,
          user_agent: (req.headers.get("user-agent") || "").slice(0, 300),
          ip_hash: ipHash,
        })
        .select("id, ref")
        .single();
      if (!error) inserted = data;
      else if (error.code === "23505") ref = makeQuoteRef();
      else throw error;
    }
    if (!inserted) throw new Error("ref collision");

    try {
      await sendAdminPushNotification({
        title: "طلب عرض سعر جديد 🧾",
        body: `${input.name} — ${input.city} — ${q.lines.length} منتج — ${q.total} ر.س`.slice(0, 140),
        url: `/admin/quotes?id=${encodeURIComponent(inserted.id)}`,
      });
    } catch (e) {
      console.error("quote push failed", e);
    }

    return NextResponse.json({ ok: true, ref: inserted.ref, ...q }, { headers });
  } catch (error) {
    console.error("POST /api/quotes error:", error);
    return fail("server", 500);
  }
}
