-- Hotmart billing, app-controlled 30-day trials, and expired-account privacy.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create table if not exists public.trial_email_claims (
  email_hash text primary key,
  created_at timestamptz not null default now()
);
alter table public.trial_email_claims enable row level security;
revoke all on public.trial_email_claims from public, anon, authenticated;
grant all on public.trial_email_claims to service_role;
insert into public.trial_email_claims (email_hash)
select distinct encode(sha256(convert_to(lower(trim(email)), 'UTF8')), 'hex')
from public.profiles where email is not null and trim(email) <> ''
on conflict do nothing;

alter table public.subscriptions
  add column if not exists plan text,
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists first_charge_at timestamptz,
  add column if not exists paid_until timestamptz,
  add column if not exists hotmart_subscriber_code text,
  add column if not exists hotmart_event_at timestamptz,
  add column if not exists retention_until timestamptz;

update public.subscriptions
set trial_started_at = coalesce(trial_started_at, updated_at),
    trial_ends_at = case when status = 'trial' then coalesce(trial_ends_at, ends_at) else trial_ends_at end,
    paid_until = case when status in ('pro', 'active', 'cancelled') then coalesce(paid_until, ends_at) else paid_until end,
    plan = case when status in ('pro', 'active', 'cancelled') then coalesce(plan, 'mensual') else plan end;

update public.subscriptions s
set trial_started_at = p.created_at,
    trial_ends_at = p.created_at + interval '30 days',
    ends_at = p.created_at + interval '30 days'
from public.profiles p
where p.id = s.user_id and s.status = 'trial' and s.ends_at > now();

create table if not exists public.hotmart_events (
  id bigint generated always as identity primary key,
  event_id text not null unique,
  event_type text not null,
  transaction_code text,
  buyer_email text,
  account_id uuid,
  received_at timestamptz not null default now(),
  payload jsonb not null,
  processed_at timestamptz,
  action text not null default 'received'
);
alter table public.hotmart_events enable row level security;
revoke all on public.hotmart_events from public, anon, authenticated;
grant all on public.hotmart_events to service_role;

create index if not exists hotmart_events_unmatched_email_idx
  on public.hotmart_events (lower(buyer_email), received_at desc)
  where account_id is null and processed_at is null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  adm text;
  email_digest text;
  trial_available boolean;
begin
  insert into public.profiles (id, full_name, email, whatsapp)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email, new.raw_user_meta_data->>'whatsapp');

  email_digest := encode(sha256(convert_to(lower(trim(coalesce(new.email, ''))), 'UTF8')), 'hex');
  insert into public.trial_email_claims (email_hash) values (email_digest)
  on conflict do nothing;
  trial_available := found;

  if trial_available then
    insert into public.subscriptions (user_id, status, plan, ends_at, trial_started_at, trial_ends_at)
    values (new.id, 'trial', null, now() + interval '30 days', now(), now() + interval '30 days');
  else
    insert into public.subscriptions (user_id, status, plan, ends_at)
    values (new.id, 'expired', null, now());
  end if;

  select admin_email into adm from public.app_config where id = 1;
  if adm is not null and lower(adm) = lower(new.email) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;

create or replace function public.has_active_plan(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions
    where user_id = _uid
      and ends_at > now()
      and status in ('trial', 'active', 'cancelled', 'pro')
  )
$$;

drop policy if exists "own contacts read" on public.contacts;
create policy "own active contacts read" on public.contacts for select to authenticated
  using (user_id = (select auth.uid()) and (select public.has_active_plan((select auth.uid()))));
drop policy if exists "own contacts delete" on public.contacts;
create policy "own active contacts delete" on public.contacts for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.has_active_plan((select auth.uid()))));

create or replace function public.list_expired_contact_titles()
returns table (id uuid, name text, client_type int, contact_status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if auth.uid() is null or public.has_active_plan(auth.uid()) then
    raise exception 'No aplica para una cuenta activa';
  end if;
  return query
    select c.id,
      coalesce(nullif(c.data->>'name', ''), 'Contacto sin nombre'),
      case when c.data->>'clientType' ~ '^[1-5]$' then (c.data->>'clientType')::int else null end,
      c.data->>'status',
      c.created_at
    from public.contacts c
    where c.user_id = auth.uid()
    order by c.created_at desc;
end $$;
revoke all on function public.list_expired_contact_titles() from public, anon;
grant execute on function public.list_expired_contact_titles() to authenticated;

do $$
begin
  if not exists (select 1 from cron.job where jobname = 'nexhom-expired-account-purge') then
    perform cron.schedule('nexhom-expired-account-purge', '15 4 * * *',
      'select public.purge_expired_nexhom_accounts()');
  end if;
end $$;

create or replace function public.set_subscription_retention()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.retention_until := new.ends_at + interval '6 months';
  return new;
end $$;
drop trigger if exists subscription_retention on public.subscriptions;
create trigger subscription_retention before insert or update of ends_at, status
  on public.subscriptions for each row execute function public.set_subscription_retention();

update public.subscriptions set retention_until = ends_at + interval '6 months'
where retention_until is null;

create or replace function public.purge_expired_nexhom_accounts()
returns integer language plpgsql security definer set search_path = public, auth as $$
declare target record; removed integer := 0;
begin
  for target in
    select s.user_id, p.email from public.subscriptions s
    left join public.profiles p on p.id = s.user_id
    where s.retention_until <= now() and s.ends_at <= now()
  loop
    delete from public.contacts where user_id = target.user_id;
    update public.hotmart_events set
      buyer_email = null, account_id = null, transaction_code = null,
      payload = '{}'::jsonb, processed_at = coalesce(processed_at, now()), action = 'account_data_purged'
      where account_id = target.user_id or (target.email is not null and lower(buyer_email) = lower(target.email));
    delete from public.subscriptions where user_id = target.user_id;
    delete from auth.users where id = target.user_id;
    removed := removed + 1;
  end loop;
  update public.hotmart_events set
    buyer_email = null, account_id = null, transaction_code = null,
    payload = '{}'::jsonb, processed_at = coalesce(processed_at, now()),
    action = 'unmatched_event_data_purged'
    where account_id is null and received_at <= now() - interval '6 months'
      and payload <> '{}'::jsonb;
  return removed;
end $$;
revoke all on function public.purge_expired_nexhom_accounts() from public, anon, authenticated;
grant execute on function public.purge_expired_nexhom_accounts() to service_role;

revoke execute on function public.redeem_code(text) from authenticated;
revoke execute on function public.admin_create_code(int, text) from authenticated;

