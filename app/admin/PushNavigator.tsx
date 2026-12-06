"use client";

import { useEffect } from "react";

/** لما تضغط على إشعار والتطبيق مفتوح، ينقلك لنفس المحادثة أو الطلب */
export default function PushNavigator() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.serviceWorker) return;
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; url?: string } | null;
      if (data?.type !== "jothrah-open" || typeof data.url !== "string") return;
      try {
        const u = new URL(data.url, window.location.origin);
        if (u.origin !== window.location.origin || !u.pathname.startsWith("/admin")) return;
        if (u.href !== window.location.href) window.location.assign(u.href);
      } catch {}
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);
  return null;
}
