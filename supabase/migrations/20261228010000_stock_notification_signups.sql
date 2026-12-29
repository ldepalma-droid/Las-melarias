create table if not exists public.stock_notification_signups (
  id uuid primary key default gen_random_uuid(),
  product_id text not null check (product_id = 'miel-natural-1kg'),
  email text not null check (
    email = lower(btrim(email))
    and length(email) between 3 and 254
    and email ~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  ),
  consent boolean not null check (consent),
  created_at timestamptz not null default now(),
  unique (product_id, email)
);

alter table public.stock_notification_signups enable row level security;

revoke all on table public.stock_notification_signups from anon, authenticated;
grant insert on table public.stock_notification_signups to anon;
grant select, delete on table public.stock_notification_signups to service_role;

drop policy if exists "Visitors can register for stock notifications"
  on public.stock_notification_signups;

create policy "Visitors can register for stock notifications"
  on public.stock_notification_signups
  for insert
  to anon
  with check (
    product_id = 'miel-natural-1kg'
    and consent = true
    and email = lower(btrim(email))
  );
