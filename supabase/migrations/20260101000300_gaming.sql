create table public.game_bank (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  granted_minutes int not null check (granted_minutes >= 0),
  used_minutes int not null default 0 check (used_minutes between 0 and granted_minutes),
  source text not null default 'normal' check (source in ('normal', 'penalty', 'emergency')),
  unique (user_id, day_date, source)
);

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  planned_minutes int not null check (planned_minutes > 0),
  ended_at timestamptz,
  ended_reason text check (ended_reason in ('timer', 'manual', 'bank_empty')),
  check (ended_at >= started_at),
  check ((ended_at is null) = (ended_reason is null))
);

create index game_sessions_user_started_idx on public.game_sessions (user_id, started_at desc);

-- Одновременно может идти только одна сессия.
create unique index game_sessions_one_active_idx
  on public.game_sessions (user_id) where ended_at is null;

create table public.weekend_bank (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance_minutes int not null default 0 check (balance_minutes >= 0),
  updated_at timestamptz not null default now(),
  reset_at timestamptz
);

create table public.emergency_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  reason text not null check (length(trim(reason)) > 0),
  cost_streak int not null default 0 check (cost_streak >= 0),
  cost_bank_minutes int not null default 0 check (cost_bank_minutes >= 0),
  granted_minutes int not null check (granted_minutes >= 0)
);

create index emergency_unlocks_user_at_idx on public.emergency_unlocks (user_id, at desc);
