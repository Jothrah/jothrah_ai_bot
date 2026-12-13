import { unstable_cache } from "next/cache";

/* تصنيفات متجر جذرة الحية من سلة (بروابطها) — يعطيها البوت للعميل مثل «تصنيف البذور» بدل ما يقول «زور المتجر». */

export type StoreCategory = { title: string; path: string; url: string };

const STORE_ID = process.env.SALLA_STORE_ID || "446051475";
const API = "https://api.salla.dev/store/v1/categories?per_page=100";

type SallaCategory = { name?: string; url?: string; sub_categories?: SallaCategory[]; children?: SallaCategory[] };

async function fetchCategories(): Promise<StoreCategory[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(API, {
      headers: { "Store-Identifier": STORE_ID, "Accept-Language": "ar", Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { data?: SallaCategory[] };
    const out: StoreCategory[] = [];
    const walk = (arr: SallaCategory[] | undefined, parent: string) => {
      for (const c of arr || []) {
        const title = String(c.name || "").trim();
        const url = String(c.url || "").trim();
        if (title && /^https:\/\/jothrah\.com\//.test(url)) out.push({ title, path: parent ? `${parent} > ${title}` : title, url });
        walk(c.sub_categories || c.children, title);
      }
    };
    walk(j.data, "");
    if (out.length < 5) throw new Error(`only ${out.length} categories`);
    return out;
  } finally {
    clearTimeout(t);
  }
}

const cached = unstable_cache(fetchCategories, ["jothrah-salla-categories-v1"], { revalidate: 60 * 60 });

let current: StoreCategory[] = [];
let loadedAt = 0;

export async function storeCategories(waitMs = 2000): Promise<StoreCategory[]> {
  if (current.length && Date.now() - loadedAt < 10 * 60 * 1000) return current;
  try {
    const got = await Promise.race([cached(), new Promise<null>((r) => setTimeout(() => r(null), waitMs))]);
    if (got && got.length) {
      current = got;
      loadedAt = Date.now();
    }
  } catch (e) {
    console.warn("categories refresh failed:", e instanceof Error ? e.message : e);
  }
  return current;
}

export function categoriesIndex(list: StoreCategory[]) {
  return list.map((c) => `${c.path}|${c.url}`).join("\n");
}
