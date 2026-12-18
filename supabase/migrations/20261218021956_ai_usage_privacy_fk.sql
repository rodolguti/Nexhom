do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.ai_usage_events'::regclass
      and conname = 'ai_usage_events_user_id_fkey'
  ) then
    alter table public.ai_usage_events
      add constraint ai_usage_events_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete set null;
  end if;
end $$;
