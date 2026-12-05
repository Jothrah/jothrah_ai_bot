import { z } from "zod";
import floors from "./quote-floors.json";

/** شرائح خصم عروض الأسعار للعملاء: الحد الأدنى 10 عبوات لكل منتج، وأقصى خصم 7% */
export const QUOTE_TIERS = [
  { min: 50, pct: 7 },
  { min: 25, pct: 6 },
  { min: 10, pct: 5 },
] as const;

export const QUOTE_MIN_QTY = 10;
export const QUOTE_MAX_QTY = 1000;
export const QUOTE_MAX_LINES = 30;
export const QUOTE_STATUSES = ["new", "contacted", "link_sent", "paid", "cancelled"] as const;

const SALLA_STORE_ID = process.env.SALLA_STORE_IDENTIFIER || "446051475";
const FLOORS = floors as Record<string, number>;

export function tierPct(qty: number) {
  return QUOTE_TIERS.find((t) => qty >= t.min)?.pct ?? 0;
}

/** أقل سعر للوحدة يحمي الربح: التكلفة + max(5, 5%). إذا ما عندنا تكلفة نعتبرها السعر − 15 */
export function floorOf(productId: string, price: number) {
  const f = FLOORS[productId];
  if (typeof f === "number" && f > 0) return f;
  const cost = Math.max(0, price - 15);
  return cost + Math.max(5, cost * 0.05);
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export const quoteItemsSchema = z
  .array(
    z.object({
      id: z.union([z.string(), z.number()]).transform((v) => String(v).replace(/\D/g, "")),
      qty: z.coerce.number().int().min(QUOTE_MIN_QTY).max(QUOTE_MAX_QTY),
    })
  )
  .min(1)
  .max(QUOTE_MAX_LINES);

export const quoteSubmitSchema = z.object({
  items: quoteItemsSchema,
  name: z.string().trim().min(2, "اكتب اسمك").max(80),
  phone: z.string().trim().min(9).max(20),
  city: z.string().trim().min(2, "اكتب المدينة").max(60),
  notes: z.string().trim().max(500).optional().default(""),
  lang: z.enum(["ar", "en"]).optional().default("ar"),
  source: z.string().max(300).optional(),
  website: z.string().max(0).optional(), // فخ للبوتات
});

export type QuoteLine = {
  id: string;
  name: string;
  url: string;
  image: string;
  qty: number;
  unitPrice: number;
  pct: number;
  unitAfter: number;
  lineTotal: number;
  lineSaving: number;
};

type SallaProduct = {
  id: number | string;
  name?: string;
  url?: string;
  status?: string;
  price?: number | { amount?: number };
  sale_price?: number | { amount?: number } | null;
  is_on_sale?: boolean;
  image?: { url?: string };
  is_available?: boolean;
};

const amount = (v: unknown) =>
  typeof v === "number" ? v : v && typeof v === "object" && "amount" in v ? Number((v as { amount?: number }).amount) : NaN;

async function fetchProduct(id: string, lang: "ar" | "en"): Promise<SallaProduct | null> {
  const r = await fetch(`https://api.salla.dev/store/v1/products/${id}/details`, {
    headers: { "Store-Identifier": SALLA_STORE_ID, "Accept-Language": lang },
    cache: "no-store",
  });
  if (!r.ok) return null;
  const j = (await r.json().catch(() => null)) as { data?: SallaProduct } | null;
  return j?.data || null;
}

/** يحسب عرض السعر من أسعار المتجر الحالية (السيرفر هو المرجع، مو المتصفح) */
export async function buildQuote(items: { id: string; qty: number }[], lang: "ar" | "en" = "ar") {
  const merged = new Map<string, number>();
  for (const it of items) if (it.id) merged.set(it.id, Math.min(QUOTE_MAX_QTY, (merged.get(it.id) || 0) + it.qty));

  const lines: QuoteLine[] = [];
  const skipped: string[] = [];
  await Promise.all(
    [...merged.entries()].map(async ([id, qty]) => {
      const p = await fetchProduct(id, lang);
      if (!p || p.status === "hidden" || p.is_available === false) return void skipped.push(id);
      const sale = p.is_on_sale ? amount(p.sale_price) : NaN;
      const unitPrice = Number.isFinite(sale) && sale > 0 ? sale : amount(p.price);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) return void skipped.push(id);
      const pct = tierPct(qty);
      const floor = floorOf(id, unitPrice);
      let unitAfter = unitPrice * (1 - pct / 100);
      if (unitAfter < floor) unitAfter = Math.min(unitPrice, floor);
      unitAfter = r2(unitAfter);
      const realPct = unitPrice > 0 ? Math.max(0, Math.round((1 - unitAfter / unitPrice) * 1000) / 10) : 0;
      lines.push({
        id,
        name: String(p.name || ""),
        url: String(p.url || ""),
        image: String(p.image?.url || ""),
        qty,
        unitPrice: r2(unitPrice),
        pct: realPct,
        unitAfter,
        lineTotal: r2(unitAfter * qty),
        lineSaving: r2((unitPrice - unitAfter) * qty),
      });
    })
  );
  const order = [...merged.keys()];
  lines.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const subtotal = r2(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0));
  const total = r2(lines.reduce((s, l) => s + l.lineTotal, 0));
  return { lines, skipped, subtotal, total, saving: r2(subtotal - total) };
}

export function normalizeSaudiPhone(raw: string) {
  let d = String(raw || "").replace(/[^\d]/g, "");
  if (d.startsWith("00966")) d = d.slice(5);
  else if (d.startsWith("966")) d = d.slice(3);
  if (d.startsWith("5") && d.length === 9) d = "0" + d;
  return /^05\d{8}$/.test(d) ? d : "";
}

export function makeQuoteRef() {
  const n = Math.floor(1000 + Math.random() * 9000);
  const t = Date.now().toString(36).slice(-3).toUpperCase();
  return `Q-${t}${n}`;
}

export const QUOTE_ADMIN_PATCH = z.object({
  status: z.enum(QUOTE_STATUSES).optional(),
  adminNote: z.string().max(1000).optional(),
  paymentLink: z.union([z.literal(""), z.string().max(500).regex(/^https:\/\/[^\s<>"]+$/)]).optional(),
});

export function quoteCors(origin?: string | null) {
  const rawAllowed = process.env.ALLOWED_ORIGIN || "https://jothrah.com";
  const allowed = rawAllowed.split(",").map((s) => s.trim()).filter(Boolean);
  const ok = origin && (allowed.includes(origin) || /^https:\/\/([a-z0-9-]+\.)?jothrah\.com$/i.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : allowed[0] || "https://jothrah.com",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}
