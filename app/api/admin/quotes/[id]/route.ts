import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { QUOTE_ADMIN_PATCH } from "@/lib/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** تحديث حالة طلب عرض السعر أو ملاحظة الإدارة أو رابط الدفع */
export async function PATCH(req: NextRequest, props: Params) {
  try {
    const { id } = await props.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false, error: "طلب غير صحيح" }, { status: 400 });
    const body = await req.json().catch(() => ({}));
    const parsed = QUOTE_ADMIN_PATCH.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: "بيانات غير صحيحة" }, { status: 400 });
    const p = parsed.data;
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (p.status !== undefined) update.status = p.status;
    if (p.adminNote !== undefined) update.admin_note = p.adminNote || null;
    if (p.paymentLink !== undefined) update.payment_link = p.paymentLink || null;
    const { data, error } = await supabaseAdmin.from("quote_requests").update(update).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ ok: false, error: "الطلب غير موجود" }, { status: 404 });
    return NextResponse.json({ ok: true, quote: data });
  } catch (error) {
    console.error("PATCH admin quote error:", error);
    return NextResponse.json({ ok: false, error: "تعذر الحفظ" }, { status: 500 });
  }
}
