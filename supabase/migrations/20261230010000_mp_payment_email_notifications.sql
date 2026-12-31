create table if not exists public.mp_payment_email_notifications (
  payment_id text primary key check (
    length(payment_id) between 1 and 30
    and payment_id ~ '^[0-9]+$'
  ),
  status text not null default 'processing'
    check (status in ('processing', 'sent', 'failed')),
  attempt_started_at timestamptz not null default now(),
  email_sent_at timestamptz
);

alter table public.mp_payment_email_notifications enable row level security;

revoke all on table public.mp_payment_email_notifications from anon, authenticated;
grant select, insert on table public.mp_payment_email_notifications to service_role;
grant update on table public.mp_payment_email_notifications to service_role;

create or replace function public.claim_mp_payment_email_notification(target_payment_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed_payment_id text;
begin
  insert into public.mp_payment_email_notifications (payment_id, status)
  values (target_payment_id, 'processing')
  on conflict (payment_id) do update
  set
    status = 'processing',
    attempt_started_at = now()
  where public.mp_payment_email_notifications.status = 'failed'
    or (
      public.mp_payment_email_notifications.status = 'processing'
      and public.mp_payment_email_notifications.attempt_started_at < now() - interval '20 minutes'
    )
  returning payment_id into claimed_payment_id;

  return claimed_payment_id is not null;
end;
$$;

revoke all on function public.claim_mp_payment_email_notification(text) from public, anon, authenticated;
grant execute on function public.claim_mp_payment_email_notification(text) to service_role;
