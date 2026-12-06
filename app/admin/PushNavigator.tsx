"use client";

import { useEffect } from "react";

/** لما تضغط على إشعار، ينقلك لنفس المحادثة أو الطلب (حتى لو التطبيق كان مقفل أو بالخلفية) */
function go(url: unknown) {
  if (typeof url !== "string") return;
  try {
    const u = new URL(url, window.location.origin);
    if (u.origin !== window.location.origin || !u.pathname.startsWith("/admin")) return;
    if (u.pathname + u.search !== window.location.pathname + window.location.search) window.location.assign(u.href);
  } catch {}
}

async function checkPending() {
  try {
    if (!("caches" in window)) return;
    const c = await caches.open("jothrah-nav");
    const res = await c.match("/__pending_open");
    if (!res) return;
    await c.delete("/__pending_open");
    const data = (await res.json()) as { url?: string; at?: number };
    if (data?.url && Date.now() - Number(data.at || 0) < 2 * 60 * 1000) go(data.url);
  } catch {}
}

export default function PushNavigator() {
  useEffect(() => {
    checkPending();
    const onVisible = () => {
      if (document.visibilityState === "visible") checkPending();
    };
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; url?: string } | null;
      if (data?.type === "jothrah-open") {
        caches?.open("jothrah-nav").then((c) => c.delete("/__pending_open")).catch(() => {});
        go(data.url);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", checkPending);
    window.addEventListener("pageshow", checkPending);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", checkPending);
      window.removeEventListener("pageshow", checkPending);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);
  return null;
}
