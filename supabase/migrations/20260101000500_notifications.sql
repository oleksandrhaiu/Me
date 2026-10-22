create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  device_label text,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  day_date date not null,
  -- Для уведомлений о сессии: за день сессий может быть несколько.
  session_id uuid references public.game_sessions (id) on delete cascade,
  sent_at timestamptz not null default now(),
  -- Защита от повторной отправки.
  unique nulls not distinct (user_id, kind, day_date, session_id)
);
