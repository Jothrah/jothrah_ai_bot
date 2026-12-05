"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Line = { id: string; name: string; url: string; qty: number; unitPrice: number; pct: number; unitAfter: number; lineTotal: number };
type Quote = {
  id: string;
  ref: string;
  status: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  city: string;
  notes: string | null;
  lang: string;
  items: Line[];
  subtotal: number;
  total: number;
  saving: number;
  admin_note: string | null;
  payment_link: string | null;
};

const STATUS: Record<string, string> = {
  new: "جديد",
  contacted: "تم التواصل",
  link_sent: "أُرسل رابط الدفع",
  paid: "مدفوع",
  cancelled: "ملغي",
};
const FILTERS = ["new", "contacted", "link_sent", "paid", "cancelled", "all"] as const;

const money = (n: number) => `${Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} ر.س`;
const when = (s: string) =>
  new Date(s).toLocaleString("ar-SA-u-nu-latn", { timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" });

function waLink(q: Quote) {
  const phone = "966" + q.customer_phone.replace(/^0/, "");
  const lines = (q.items || []).map((l) => `• ${l.name} × ${l.qty} = ${money(l.lineTotal)}`).join("\n");
  const text =
    `هلا ${q.customer_name}، معك متجر جذرة 🌿\n` +
    `بخصوص طلب عرض السعر رقم ${q.ref}:\n${lines}\n` +
    `الإجمالي بعد الخصم: ${money(q.total)}` +
    (q.payment_link ? `\nرابط الدفع: ${q.payment_link}` : "");
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export default function QuotesClient({
  initialQuotes,
  initialSelectedId,
  loadError,
}: {
  initialQuotes: Quote[];
  initialSelectedId: string;
  loadError: string;
}) {
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(initialSelectedId ? "all" : "new");
  const [selected, setSelected] = useState(initialSelectedId);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(loadError);

  const list = useMemo(() => quotes.filter((q) => filter === "all" || q.status === filter), [quotes, filter]);
  const cur = quotes.find((q) => q.id === selected) || null;

  async function patch(id: string, body: Record<string, unknown>) {
    setSaving(true);
    setMsg("");
    try {
      const r = await fetch(`/api/admin/quotes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "تعذر الحفظ");
      setQuotes((qs) => qs.map((q) => (q.id === id ? j.quote : q)));
      setMsg("تم الحفظ");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "تعذر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="qt" dir="rtl">
      <style>{CSS}</style>
      <header className="qt-top">
        <nav className="qt-tabs" aria-label="أقسام لوحة الإدارة">
          <Link href="/admin/conversations" prefetch>💬 محادثات</Link>
          <Link href="/admin/bookings" prefetch>📅 حجوزات</Link>
          <Link href="/admin/finance" prefetch>💰 المالية</Link>
          <a href="/admin/watermark">🖼️ الصور</a>
          <Link href="/admin/quotes" aria-current="page">🧾 العروض</Link>
        </nav>
        <div className="qt-head">
          <b>طلبات عروض الأسعار</b>
          <small>{quotes.filter((q) => q.status === "new").length} طلب جديد</small>
        </div>
      </header>

      <main className="qt-body">
        <section className={`qt-list ${cur ? "has-sel" : ""}`}>
          <div className="qt-filters" role="tablist">
            {FILTERS.map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}>
                {f === "all" ? "الكل" : STATUS[f]}
              </button>
            ))}
          </div>
          {msg && !cur ? <p className="qt-msg">{msg}</p> : null}
          {list.length === 0 ? (
            <p className="qt-empty">ما فيه طلبات هنا.</p>
          ) : (
            list.map((q) => (
              <button key={q.id} className={`qt-card ${q.id === selected ? "on" : ""}`} onClick={() => setSelected(q.id)}>
                <span className="qt-row">
                  <b>{q.customer_name}</b>
                  <span className={`qt-st st-${q.status}`}>{STATUS[q.status] || q.status}</span>
                </span>
                <span className="qt-row sub">
                  <span>{q.city} · {(q.items || []).length} منتج</span>
                  <b>{money(q.total)}</b>
                </span>
                <span className="qt-row sub">
                  <span>{q.ref}</span>
                  <span>{when(q.created_at)}</span>
                </span>
              </button>
            ))
          )}
        </section>

        {cur ? (
          <section className="qt-detail">
            <button className="qt-back" onClick={() => setSelected("")}>→ رجوع للقائمة</button>
            <h2>{cur.customer_name} <small>{cur.ref}</small></h2>
            <p className="qt-meta">
              <a href={`tel:${cur.customer_phone}`} dir="ltr">{cur.customer_phone}</a> · {cur.city} · {when(cur.created_at)} · {cur.lang === "en" ? "إنجليزي" : "عربي"}
            </p>
            {cur.notes ? <p className="qt-note">ملاحظة العميل: {cur.notes}</p> : null}

            <div className="qt-table" role="table">
              <div className="qt-tr th" role="row">
                <span>المنتج</span><span>الكمية</span><span>السعر</span><span>الخصم</span><span>بعد الخصم</span><span>الإجمالي</span>
              </div>
              {(cur.items || []).map((l) => (
                <div className="qt-tr" role="row" key={l.id}>
                  <span>{l.url ? <a href={l.url} target="_blank" rel="noreferrer">{l.name}</a> : l.name}</span>
                  <span>{l.qty}</span>
                  <span>{money(l.unitPrice)}</span>
                  <span>{l.pct}%</span>
                  <span>{money(l.unitAfter)}</span>
                  <span><b>{money(l.lineTotal)}</b></span>
                </div>
              ))}
            </div>
            <div className="qt-sum">
              <span>قبل الخصم: {money(cur.subtotal)}</span>
              <span>الخصم: {money(cur.saving)}</span>
              <b>الإجمالي: {money(cur.total)}</b>
            </div>
            <p className="qt-hint">الشحن ما هو محسوب في العرض. أنشئ رابط الدفع من سلة بالإجمالي، وضيف عليه الشحن إذا يلزم.</p>

            <label className="qt-field">
              <span>الحالة</span>
              <select value={cur.status} disabled={saving} onChange={(e) => patch(cur.id, { status: e.target.value })}>
                {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="qt-field">
              <span>رابط الدفع</span>
              <input
                dir="ltr"
                defaultValue={cur.payment_link || ""}
                key={`pl-${cur.id}`}
                placeholder="https://"
                onBlur={(e) => e.target.value !== (cur.payment_link || "") && patch(cur.id, { paymentLink: e.target.value.trim() })}
              />
            </label>
            <label className="qt-field">
              <span>ملاحظتي</span>
              <textarea
                defaultValue={cur.admin_note || ""}
                key={`an-${cur.id}`}
                rows={3}
                onBlur={(e) => e.target.value !== (cur.admin_note || "") && patch(cur.id, { adminNote: e.target.value })}
              />
            </label>
            <div className="qt-actions">
              <a className="qt-btn wa" href={waLink(cur)} target="_blank" rel="noreferrer">مراسلة العميل على الواتساب</a>
            </div>
            {msg ? <p className="qt-msg">{msg}</p> : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}

const CSS = `
html,body{background:#0b2e1f;margin:0}
.qt{min-height:100vh;background:#f4f1ea;color:#0f1f17;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif}
.qt-top{background:#0b2e1f;color:#fff;padding-bottom:12px}
.qt-tabs{max-width:1280px;margin:0 auto;padding:12px 16px 0;display:flex;gap:6px}
.qt-tabs a{flex:1;text-align:center;text-decoration:none;font-weight:700;font-size:14px;padding:10px 4px;border-radius:12px;color:#d5e4dc;background:#173f2e;white-space:nowrap}
.qt-tabs a[aria-current=page]{background:#e2b64c;color:#0b2e1f}
.qt-tabs a:focus-visible{outline:3px solid #e2b64c;outline-offset:2px}
.qt-head{max-width:1280px;margin:0 auto;padding:14px 16px 0;display:flex;align-items:baseline;gap:10px}
.qt-head b{font-size:19px}.qt-head small{color:#cfe0d6}
.qt-body{max-width:1280px;margin:0 auto;padding:16px;display:grid;grid-template-columns:380px 1fr;gap:16px;align-items:start}
.qt-filters{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.qt-filters button{border:1px solid #c9d6cd;background:#fff;color:#0f1f17;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.qt-filters button[aria-selected=true]{background:#0b2e1f;color:#fff;border-color:#0b2e1f}
.qt-card{display:block;width:100%;text-align:right;background:#fff;border:1px solid #d9e2dc;border-radius:14px;padding:12px;margin-bottom:8px;font:inherit;color:inherit;cursor:pointer}
.qt-card.on{border-color:#0b2e1f;box-shadow:0 0 0 2px #0b2e1f inset}
.qt-row{display:flex;justify-content:space-between;gap:8px;align-items:center}
.qt-row.sub{margin-top:6px;font-size:13px;color:#3d5246}
.qt-st{font-size:12px;font-weight:700;border-radius:999px;padding:3px 9px;background:#e8eee9;color:#0b2e1f}
.st-new{background:#e2b64c;color:#2a1f00}.st-paid{background:#1f7a4a;color:#fff}.st-cancelled{background:#e9d3d3;color:#7a1f1f}.st-link_sent{background:#d6e6f5;color:#123a5c}
.qt-detail{background:#fff;border:1px solid #d9e2dc;border-radius:16px;padding:18px}
.qt-detail h2{margin:0 0 4px;font-size:20px}.qt-detail h2 small{font-size:13px;color:#566b5e;font-weight:600}
.qt-meta{margin:0 0 10px;color:#3d5246;font-size:14px}.qt-meta a{color:#0b2e1f;font-weight:700}
.qt-note{background:#fbf6e8;border-radius:10px;padding:10px;margin:0 0 12px}
.qt-table{border:1px solid #d9e2dc;border-radius:12px;overflow:hidden;font-size:14px}
.qt-tr{display:grid;grid-template-columns:2.4fr .7fr 1fr .7fr 1fr 1.1fr;gap:6px;padding:9px 10px;border-top:1px solid #edf1ee;align-items:center}
.qt-tr.th{background:#0b2e1f;color:#fff;font-weight:700;border-top:0;font-size:13px}
.qt-tr a{color:#0b2e1f;font-weight:600}
.qt-sum{display:flex;flex-wrap:wrap;gap:14px;justify-content:flex-end;margin:12px 0 4px;font-size:15px}
.qt-sum b{font-size:17px;color:#0b2e1f}
.qt-hint{font-size:13px;color:#566b5e;margin:6px 0 14px}
.qt-field{display:block;margin-bottom:12px}.qt-field span{display:block;font-weight:700;font-size:14px;margin-bottom:5px}
.qt-field select,.qt-field input,.qt-field textarea{width:100%;box-sizing:border-box;border:1px solid #c9d6cd;border-radius:10px;padding:10px;font:inherit;font-size:15px;background:#fff;color:#0f1f17}
.qt-actions{display:flex;gap:8px;flex-wrap:wrap}
.qt-btn{display:inline-block;text-decoration:none;font-weight:700;padding:11px 16px;border-radius:12px}
.qt-btn.wa{background:#1f7a4a;color:#fff}
.qt-msg{color:#0b2e1f;font-weight:600}.qt-empty{color:#566b5e}
.qt-back{display:none;border:0;background:none;font:inherit;font-weight:700;color:#0b2e1f;padding:0 0 10px;cursor:pointer}
@media (max-width:900px){
  .qt-body{grid-template-columns:1fr}
  .qt-list.has-sel{display:none}
  .qt-back{display:block}
  .qt-tr{grid-template-columns:1fr 1fr;row-gap:2px}
  .qt-tr.th{display:none}
  .qt-tr span:first-child{grid-column:1/-1;font-weight:700}
}
@media (max-width:400px){.qt-tabs a{font-size:12px;padding-inline:2px}}
`;
