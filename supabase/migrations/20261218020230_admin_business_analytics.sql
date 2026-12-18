-- Private accounting and AI usage ledgers for the business admin dashboard.
update public.app_config
set admin_email = 'rodolguti@gmail.com'
where id = 1 and (admin_email is null or lower(admin_email) = 'rodolguti@gmail.com');

create table if not exists public.admin_monthly_expenses (
  id uuid primary key default gen_random_uuid(),
  month date not null,
  label text not null check (length(trim(label)) between 1 and 120),
  amount_usd numeric(12,2) not null check (amount_usd >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists admin_monthly_expenses_month_idx on public.admin_monthly_expenses(month);
alter table public.admin_monthly_expenses enable row level security;
revoke all on public.admin_monthly_expenses from public, anon, authenticated;
grant all on public.admin_monthly_expenses to service_role;

create table if not exists public.ai_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cached_input_tokens integer not null default 0 check (cached_input_tokens >= 0),
  attempt integer not null default 1 check (attempt > 0),
  purpose text not null default 'result',
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_events_created_at_idx on public.ai_usage_events(created_at);
alter table public.ai_usage_events enable row level security;
revoke all on public.ai_usage_events from public, anon, authenticated;
grant all on public.ai_usage_events to service_role;

create table if not exists public.ai_model_prices (
  model text primary key,
  input_usd_per_million numeric(14,6) not null check (input_usd_per_million >= 0),
  output_usd_per_million numeric(14,6) not null check (output_usd_per_million >= 0),
  cached_input_usd_per_million numeric(14,6) not null default 0 check (cached_input_usd_per_million >= 0),
  updated_at timestamptz not null default now()
);
alter table public.ai_model_prices enable row level security;
revoke all on public.ai_model_prices from public, anon, authenticated;
grant all on public.ai_model_prices to service_role;

-- OpenAI published rates for GPT-6 Luna; stored centrally so the administrator can update them.
insert into public.ai_model_prices(model, input_usd_per_million, output_usd_per_million, cached_input_usd_per_million)
values ('gpt-6-luna', 0.10, 0.50, 0.01)
on conflict (model) do nothing;
