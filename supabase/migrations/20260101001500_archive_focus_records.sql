-- Архив: сюда дело кладёт сам человек. Сделанное остаётся в своём дне вместе с очками.
alter table public.focus_tasks add column archived_at timestamptz;

-- Название своего таймера и записи, внесённые вручную. За вторые очков нет.
alter table public.focus_sessions
  add column title text check (length(title) between 1 and 100),
  add column manual boolean not null default false;

create table public.focus_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  minutes int not null check (minutes between 1 and 180),
  created_at timestamptz not null default now()
);
create index focus_presets_user_idx on public.focus_presets (user_id);

alter table public.focus_presets enable row level security;
revoke all on public.focus_presets from anon, authenticated;
grant select on public.focus_presets to authenticated;
grant all on public.focus_presets to service_role;
create policy "own rows are readable" on public.focus_presets
  for select to authenticated using ((select auth.uid()) = user_id);
