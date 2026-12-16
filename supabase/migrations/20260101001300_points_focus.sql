-- Игровое время зарабатывается: минуты фокуса умножаются на сложность дела.

alter table public.focus_tasks
  add column difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  -- «Если застряну, то…» для сложных дел.
  add column plan text,
  -- Насколько трудно было на самом деле.
  add column felt text check (felt in ('easy', 'medium', 'hard'));
update public.focus_tasks set difficulty = 'hard' where is_important;

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  task_id uuid references public.focus_tasks (id) on delete set null,
  -- null: секундомер без заданного конца.
  planned_minutes int check (planned_minutes between 1 and 180),
  started_at timestamptz not null,
  -- Когда таймер запущен в последний раз. null: пауза или конец.
  resumed_at timestamptz,
  active_seconds int not null default 0 check (active_seconds >= 0),
  ended_at timestamptz,
  distractions text[] not null default '{}',
  check (ended_at is null or resumed_at is null)
);

create index focus_sessions_user_day_idx on public.focus_sessions (user_id, day_date);
create index focus_sessions_task_idx on public.focus_sessions (task_id);
create unique index focus_sessions_one_active_idx
  on public.focus_sessions (user_id) where ended_at is null;

-- Тяга поиграть, с которой человек справлялся или нет.
create table public.urges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  at timestamptz not null default now(),
  intensity int not null check (intensity between 0 and 10),
  intensity_after int check (intensity_after between 0 and 10),
  motive text,
  action text not null check (action in ('pause', 'relax', 'move', 'plan')),
  resisted boolean not null
);

create index urges_user_day_idx on public.urges (user_id, day_date);

alter table public.game_sessions
  add column game text,
  add column motive text,
  add column urge int check (urge between 0 and 10),
  add column mood_after int check (mood_after between 1 and 5),
  add column stopped_in_time boolean;

alter table public.settings add column urge_plan text not null default '';

-- Срыв разбираем, а не наказываем потерей стрика.
alter table public.settings alter column emergency_resets_streak set default false;
update public.settings set emergency_resets_streak = false;

do $$
declare
  t text;
begin
  foreach t in array array['focus_sessions', 'urges']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "own rows are readable" on public.%I
         for select to authenticated using ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end;
$$;

create or replace function public.carry_over_tasks(p_user_id uuid, p_today date)
returns void
language sql
set search_path = ''
as $$
  with carried as (
    update public.focus_tasks
    set status = 'carried'
    where user_id = p_user_id and day_date < p_today and status = 'open'
    returning *
  )
  insert into public.focus_tasks
    (user_id, day_date, title, is_important, difficulty, plan, note, carried_from_date,
     carry_count, keep_reason, created_at)
  select user_id, p_today, title, is_important, difficulty, plan, note, day_date,
    carry_count + 1, keep_reason, created_at
  from carried;
$$;

-- Вместе с сессией записываем, во что и зачем играют.
drop function public.start_game_session(uuid, date, text, int, timestamptz);

create function public.start_game_session(
  p_user_id uuid,
  p_day_date date,
  p_source text,
  p_minutes int,
  p_now timestamptz,
  p_game text,
  p_motive text,
  p_urge int
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  bank_id uuid;
begin
  if p_minutes <= 0 or exists (
    select 1 from public.game_sessions where user_id = p_user_id and ended_at is null
  ) then
    return;
  end if;

  insert into public.game_bank as b (user_id, day_date, source, granted_minutes)
  values (p_user_id, p_day_date, p_source, p_minutes)
  on conflict (user_id, day_date, source)
    do update set granted_minutes = b.used_minutes + excluded.granted_minutes
  returning b.id into bank_id;

  insert into public.game_sessions
    (user_id, bank_id, started_at, planned_minutes, game, motive, urge)
  values (p_user_id, bank_id, p_now, p_minutes, p_game, p_motive, p_urge)
  on conflict (user_id) where ended_at is null do nothing;
end;
$$;

revoke execute on function
  public.start_game_session(uuid, date, text, int, timestamptz, text, text, int)
  from public, anon, authenticated;
grant execute on function
  public.start_game_session(uuid, date, text, int, timestamptz, text, text, int)
  to service_role;
