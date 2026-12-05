-- طلبات عروض الأسعار من عملاء متجر جذرة
create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new'
    check (status in ('new','contacted','link_sent','paid','cancelled')),
  customer_name text not null,
  customer_phone text not null,
  city text not null,
  notes text,
  lang text not null default 'ar',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  saving numeric(12,2) not null default 0,
  admin_note text,
  payment_link text,
  source text,
  user_agent text,
  ip_hash text
);

create index if not exists quote_requests_created_idx on public.quote_requests (created_at desc);
create index if not exists quote_requests_status_idx on public.quote_requests (status);
create index if not exists quote_requests_phone_idx on public.quote_requests (customer_phone);

-- القراءة والكتابة من السيرفر فقط (مفتاح الخدمة)، ما فيه وصول عام
alter table public.quote_requests enable row level security;
