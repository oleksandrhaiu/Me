create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  active boolean not null default true,
  sort_order int not null default 0,
  bonus_eligible boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create index habits_user_idx on public.habits (user_id, sort_order);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  day_date date not null,
  done_at timestamptz not null default now(),
  unique (habit_id, day_date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index habit_logs_user_day_idx on public.habit_logs (user_id, day_date);

create table public.streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('sleep', 'slots', 'habit')),
  habit_id uuid,
  current int not null default 0 check (current >= 0),
  best int not null default 0 check (best >= current),
  last_day date,
  check ((kind = 'habit') = (habit_id is not null)),
  unique nulls not distinct (user_id, kind, habit_id),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create table public.grace_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  day_date date not null,
  used_for text not null check (used_for in ('sleep', 'slots', 'habit')),
  unique (user_id, day_date)
);

create index grace_days_user_month_idx on public.grace_days (user_id, month);
