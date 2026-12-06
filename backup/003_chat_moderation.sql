-- تنبيهات وحظر الدردشة (ألفاظ بذيئة): تنبيهين ثم حظر 7 أيام
create table if not exists public.chat_moderation (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  visitor_id text,
  ip_hash text,
  conversation_id uuid,
  kind text not null check (kind in ('warn','block')),
  source text not null default 'auto' check (source in ('auto','manual')),
  reason text,
  message text,
  expires_at timestamptz,
  lifted_at timestamptz
);
create index if not exists chat_moderation_visitor_idx on public.chat_moderation (visitor_id, kind, created_at desc);
create index if not exists chat_moderation_ip_idx on public.chat_moderation (ip_hash, kind, created_at desc);
create index if not exists chat_moderation_conv_idx on public.chat_moderation (conversation_id);
alter table public.chat_moderation enable row level security;
