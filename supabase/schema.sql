-- MakeItHealthy schema. Run this in the Supabase SQL editor once.

-- ============ profiles ============
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  age int,
  sex text check (sex in ('male', 'female')),
  weight_kg numeric,
  height_cm numeric,
  activity_level text check (
    activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  activity_description text not null default '',
  goal text check (goal in ('lose_fat', 'maintain', 'build_muscle')),
  dietary_restrictions text[] default '{}',
  hard_constraints text default '',
  target_calories int,
  target_protein_g int,
  target_carbs_g int,
  target_fat_g int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists activity_description text not null default '';

alter table public.profiles enable row level security;

create policy "profiles owner select" on public.profiles
  for select using (auth.uid() = user_id);
create policy "profiles owner insert" on public.profiles
  for insert with check (auth.uid() = user_id);
create policy "profiles owner update" on public.profiles
  for update using (auth.uid() = user_id);
create policy "profiles owner delete" on public.profiles
  for delete using (auth.uid() = user_id);

-- ============ user_pantries ============
create table if not exists public.user_pantries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.user_pantries enable row level security;

create policy "pantries owner select" on public.user_pantries
  for select using (auth.uid() = user_id);
create policy "pantries owner insert" on public.user_pantries
  for insert with check (auth.uid() = user_id);
create policy "pantries owner update" on public.user_pantries
  for update using (auth.uid() = user_id);
create policy "pantries owner delete" on public.user_pantries
  for delete using (auth.uid() = user_id);

-- ============ saved_recipes ============
create table if not exists public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  mode text not null check (mode in ('text', 'pantry', 'photo')),
  recipe jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists saved_recipes_user_idx
  on public.saved_recipes (user_id, created_at desc);

alter table public.saved_recipes enable row level security;

create policy "recipes owner select" on public.saved_recipes
  for select using (auth.uid() = user_id);
create policy "recipes owner insert" on public.saved_recipes
  for insert with check (auth.uid() = user_id);
create policy "recipes owner delete" on public.saved_recipes
  for delete using (auth.uid() = user_id);

-- ============ ai_usage ============
-- One row per user per day, plus one global row per day
-- (user_id = '00000000-0000-0000-0000-000000000000' sentinel).
-- Written ONLY by the server via the service-role key; no client policies.
create table if not exists public.ai_usage (
  user_id uuid not null,
  usage_date date not null,
  call_count int not null default 0,
  primary key (user_id, usage_date)
);

alter table public.ai_usage enable row level security;
-- No policies on purpose: only the service-role key (which bypasses RLS) touches this.

-- Atomic increment helper used by the server.
create or replace function public.increment_ai_usage(p_user_id uuid, p_date date)
returns int
language sql
security definer
as $$
  insert into public.ai_usage (user_id, usage_date, call_count)
  values (p_user_id, p_date, 1)
  on conflict (user_id, usage_date)
  do update set call_count = public.ai_usage.call_count + 1
  returning call_count;
$$;

revoke execute on function public.increment_ai_usage from public, anon, authenticated;

-- Atomic check-and-increment used by the server to enforce caps without a
-- read/increment race. Increments the user and global counters only if BOTH
-- are still under their caps, and returns whether the call is allowed.
create or replace function public.consume_ai_usage(
  p_user_id uuid,
  p_date date,
  p_user_cap int,
  p_global_cap int,
  p_global_sentinel uuid
)
returns table (allowed boolean, reason text)
language plpgsql
security definer
as $$
declare
  v_user_count int;
  v_global_count int;
begin
  -- Lock/create both counter rows so concurrent calls serialize.
  insert into public.ai_usage (user_id, usage_date, call_count)
  values (p_user_id, p_date, 0)
  on conflict (user_id, usage_date) do nothing;
  insert into public.ai_usage (user_id, usage_date, call_count)
  values (p_global_sentinel, p_date, 0)
  on conflict (user_id, usage_date) do nothing;

  select call_count into v_global_count
  from public.ai_usage
  where user_id = p_global_sentinel and usage_date = p_date
  for update;

  if v_global_count >= p_global_cap then
    return query select false, 'global';
    return;
  end if;

  select call_count into v_user_count
  from public.ai_usage
  where user_id = p_user_id and usage_date = p_date
  for update;

  if v_user_count >= p_user_cap then
    return query select false, 'user';
    return;
  end if;

  update public.ai_usage set call_count = call_count + 1
  where user_id = p_user_id and usage_date = p_date;
  update public.ai_usage set call_count = call_count + 1
  where user_id = p_global_sentinel and usage_date = p_date;

  return query select true, null::text;
end;
$$;

revoke execute on function public.consume_ai_usage from public, anon, authenticated;

-- Refund a reserved slot (user + global) when the AI call itself fails,
-- so transient provider errors don't burn a user's daily quota.
create or replace function public.refund_ai_usage(
  p_user_id uuid,
  p_date date,
  p_global_sentinel uuid
)
returns void
language sql
security definer
as $$
  update public.ai_usage set call_count = greatest(0, call_count - 1)
  where usage_date = p_date and user_id in (p_user_id, p_global_sentinel);
$$;

revoke execute on function public.refund_ai_usage from public, anon, authenticated;

-- Optional retention: drop usage rows older than 30 days to keep the table small.
-- Schedule with pg_cron if available:
--   select cron.schedule('ai_usage_cleanup', '0 4 * * *',
--     $$delete from public.ai_usage where usage_date < current_date - interval '30 days'$$);
