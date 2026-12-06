import { NextRequest, NextResponse } from "next/server";
import { sendAdminPushNotification } from "@/lib/admin-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** إشعار تجربة للإدارة فقط (محمي بتسجيل دخول الإدارة) */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const v = Number(body.variant) || 1;
  const variants: Record<number, { title: string; body: string; url: string }> = {
    1: { title: "رسالة جديدة من عميل جذرة", body: "تجربة 1: بنفس شكل إشعار المحادثات", url: "/admin/conversations" },
    2: { title: "طلب عرض سعر جديد", body: "تجربة 2: عرض سعر بدون رموز", url: "/admin/quotes" },
    3: { title: "طلب عرض سعر جديد 🧾", body: "تجربة 3 — بنفس شكل إشعار العروض — 940.5 ر.س", url: "/admin/quotes?id=test" },
  };
  const chosen = { ...(variants[v] || variants[1]) };
  if (typeof body.url === "string" && body.url.startsWith("/admin/")) chosen.url = body.url.slice(0, 200);
  await sendAdminPushNotification(chosen);
  return NextResponse.json({ ok: true, variant: v });
}
