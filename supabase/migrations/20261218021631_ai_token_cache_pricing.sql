alter table public.ai_usage_events
  add column if not exists cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0);
alter table public.ai_model_prices
  add column if not exists cache_write_usd_per_million numeric(14,6) not null default 0 check (cache_write_usd_per_million >= 0);
update public.ai_model_prices
set cache_write_usd_per_million = 0.125, updated_at = now()
where model = 'gpt-6-luna' and cache_write_usd_per_million = 0;
