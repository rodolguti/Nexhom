
create type public.app_role as enum ('admin','user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.app_config (
  id int primary key default 1 check (id = 1),
  payment_url text,
  sales_whatsapp text,
  admin_email text,
  updated_at timestamptz not null default now()
);
grant select, update on public.app_config to authenticated;
grant all on public.app_config to service_role;
alter table public.app_config enable row level security;
create policy "read config" on public.app_config for select to authenticated using (true);
create policy "admin updates config" on public.app_config for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.app_config (id) values (1);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  whatsapp text,
  settings jsonb,
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.subscriptions (
  user_id uuid primary key,
  status text not null default 'trial',
  ends_at timestamptz not null,
  updated_at timestamptz not null default now()
);
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
alter table public.subscriptions enable row level security;
create policy "own sub read" on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.has_active_plan(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subscriptions where user_id = _uid and ends_at > now())
$$;
revoke execute on function public.has_active_plan(uuid) from public, anon;
grant execute on function public.has_active_plan(uuid) to authenticated, service_role;

create table public.contacts (
  id uuid primary key,
  user_id uuid not null,
  data jsonb not null,
  phones text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contacts_user_idx on public.contacts (user_id, created_at desc);
create index contacts_phones_idx on public.contacts using gin (phones);
grant select, insert, update, delete on public.contacts to authenticated;
grant all on public.contacts to service_role;
alter table public.contacts enable row level security;
create policy "own contacts read" on public.contacts for select to authenticated using (user_id = (select auth.uid()));
create policy "own contacts insert" on public.contacts for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.has_active_plan((select auth.uid()))));
create policy "own contacts update" on public.contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select public.has_active_plan((select auth.uid()))));
create policy "own contacts delete" on public.contacts for delete to authenticated using (user_id = (select auth.uid()));

create table public.activation_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  days int not null check (days in (30, 90, 365)),
  note text,
  is_used boolean not null default false,
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.activation_codes to authenticated;
grant all on public.activation_codes to service_role;
alter table public.activation_codes enable row level security;
create policy "admin reads codes" on public.activation_codes for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare adm text;
begin
  insert into public.profiles (id, full_name, email, whatsapp)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email, new.raw_user_meta_data->>'whatsapp');
  insert into public.subscriptions (user_id, status, ends_at) values (new.id, 'trial', now() + interval '7 days');
  select admin_email into adm from public.app_config where id = 1;
  if adm is not null and lower(adm) = lower(new.email) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.redeem_code(_code text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare c public.activation_codes; uid uuid := auth.uid(); new_end timestamptz;
begin
  if uid is null then raise exception 'No autenticado'; end if;
  select * into c from public.activation_codes where code = upper(trim(_code)) for update;
  if not found then raise exception 'Código no válido'; end if;
  if c.is_used then raise exception 'Este código ya fue usado'; end if;
  update public.activation_codes set is_used = true, used_by = uid, used_at = now() where id = c.id;
  update public.subscriptions
     set ends_at = greatest(ends_at, now()) + make_interval(days => c.days), status = 'pro', updated_at = now()
   where user_id = uid returning ends_at into new_end;
  return new_end;
end $$;
revoke execute on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;

create or replace function public.admin_create_code(_days int, _note text)
returns text language plpgsql security definer set search_path = public as $$
declare k text; chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Solo administrador'; end if;
  loop
    k := 'NXH-';
    for i in 1..8 loop
      k := k || substr(chars, 1 + floor(random() * length(chars))::int, 1);
      if i = 4 then k := k || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.activation_codes where code = k);
  end loop;
  insert into public.activation_codes (code, days, note) values (k, _days, nullif(trim(_note), ''));
  return k;
end $$;
revoke execute on function public.admin_create_code(int, text) from public, anon;
grant execute on function public.admin_create_code(int, text) to authenticated;
