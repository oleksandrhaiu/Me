-- day_date везде: логическая дата дня, который заканчивается в profiles.day_close_time.

create table public.days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  mode text not null default 'normal' check (mode in ('normal', 'sick', 'weekend', 'grace')),
  sleep_status text not null default 'pending' check (sleep_status in ('pending', 'ok', 'failed')),
  slots_total int not null default 0 check (slots_total between 0 and 4),
  slots_done int not null default 0 check (slots_done between 0 and slots_total),
  gate_status text check (
    gate_status in (
      'LOCKED_SLEEP', 'LOCKED_TASKS', 'UNLOCKED', 'IN_SESSION',
      'PENALTY', 'EXHAUSTED', 'OVERRIDDEN', 'REST'
    )
  ),
  closed_at timestamptz,
  primary key (user_id, day_date)
);

create table public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  bedtime_at timestamptz,
  wake_at timestamptz,
  source text not null default 'button' check (source in ('button', 'shortcut')),
  status text not null default 'pending' check (status in ('pending', 'ok', 'failed')),
  duration_minutes int check (duration_minutes >= 0),
  unique (user_id, day_date),
  check (wake_at > bedtime_at)
);

create table public.focus_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  title text not null check (length(trim(title)) > 0),
  is_important boolean not null default false,
  status text not null default 'open' check (status in ('open', 'done', 'carried')),
  done_at timestamptz,
  note text,
  carried_from_date date,
  carry_count int not null default 0 check (carry_count >= 0),
  created_at timestamptz not null default now(),
  check ((status = 'done') = (done_at is not null)),
  -- Для важных задач заметка «что сделано» обязательна.
  check (not (is_important and status = 'done') or length(trim(coalesce(note, ''))) > 0)
);

create index focus_tasks_user_day_idx on public.focus_tasks (user_id, day_date);
