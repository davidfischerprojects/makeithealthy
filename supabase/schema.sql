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
