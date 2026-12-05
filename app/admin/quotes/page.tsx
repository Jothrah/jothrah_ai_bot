import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase-admin";
import QuotesClient from "./QuotesClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "طلبات عروض الأسعار | جذرة",
};

type PageProps = { searchParams?: Promise<{ id?: string }> };

export default async function QuotesPage({ searchParams }: PageProps) {
  const sp = (await searchParams) || {};
  const { data, error } = await supabaseAdmin
    .from("quote_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);
  return (
    <QuotesClient
      initialQuotes={data || []}
      initialSelectedId={String(sp.id || "")}
      loadError={error ? "تعذر تحميل الطلبات" : ""}
    />
  );
}
