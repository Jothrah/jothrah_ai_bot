import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildQuote, quoteCors, quoteItemsSchema } from "@/lib/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: quoteCors(req.headers.get("origin")) });
}

const schema = z.object({ items: quoteItemsSchema, lang: z.enum(["ar", "en"]).optional().default("ar") });

/** معاينة عرض السعر: يرجّع الأسعار بعد الخصم بدون حفظ */
export async function POST(req: NextRequest) {
  const headers = quoteCors(req.headers.get("origin"));
  try {
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "min_qty" }, { status: 400, headers });
    }
    const q = await buildQuote(parsed.data.items, parsed.data.lang);
    return NextResponse.json({ ok: true, ...q }, { headers });
  } catch (e) {
    console.error("POST /api/quotes/preview", e);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500, headers });
  }
}
