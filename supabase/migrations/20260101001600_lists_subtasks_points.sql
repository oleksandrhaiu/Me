-- День судим по очкам, а не по числу дел.
alter table public.days add column points int not null default 0;

create table public.task_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 60),
  created_at timestamptz not null default now()
);
create index task_lists_user_idx on public.task_lists (user_id);

alter table public.task_lists enable row level security;
revoke all on public.task_lists from anon, authenticated;
grant select on public.task_lists to authenticated;
grant all on public.task_lists to service_role;
create policy "own rows are readable" on public.task_lists
  for select to authenticated using ((select auth.uid()) = user_id);

-- Удаление списка или главного дела сами дела не трогает.
alter table public.focus_tasks
  add column list_id uuid references public.task_lists (id) on delete set null,
  add column parent_id uuid references public.focus_tasks (id) on delete set null,
  add column pinned boolean not null default false,
  add column tags text[] not null default '{}' check (cardinality(tags) <= 10),
  add constraint focus_tasks_not_own_parent check (parent_id <> id);
create index focus_tasks_parent_idx on public.focus_tasks (parent_id);
create index focus_tasks_list_idx on public.focus_tasks (list_id);

-- При переносе у дела появляется новая строка, поэтому связь с главным делом
-- переводим на неё: и у перенесённых подзадач, и у оставшихся на месте.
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
  ),
  fresh as materialized (
    select *, gen_random_uuid() as new_id from carried
  ),
  kept as (
    update public.focus_tasks t
    set parent_id = f.new_id
    from fresh f
    where t.user_id = p_user_id
      and t.parent_id = f.id
      and (t.status = 'done' or (t.status = 'open' and (t.day_date is null or t.day_date >= p_today)))
  )
  insert into public.focus_tasks
    (id, user_id, day_date, title, difficulty, priority, plan, note, carried_from_date,
     carry_count, keep_reason, created_at, list_id, pinned, tags, parent_id)
  select f.new_id, f.user_id, p_today, f.title, f.difficulty, f.priority, f.plan, f.note, f.day_date,
    f.carry_count + 1, f.keep_reason, f.created_at, f.list_id, f.pinned, f.tags,
    coalesce(p.new_id, f.parent_id)
  from fresh f
  left join fresh p on p.id = f.parent_id;
$$;

-- То же, что раньше, и вдобавок очки дня.
create or replace function public.close_day(
  p_user_id uuid,
  p_day_date date,
  p_day jsonb,
  p_streaks jsonb,
  p_bank_minutes int,
  p_bank_reset_day date,
  p_now timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.days as d
    (user_id, day_date, mode, sleep_status, slots_total, slots_done, points, gate_status, closed_at)
  select p_user_id, p_day_date, r.mode, r.sleep_status, r.slots_total, r.slots_done, coalesce(r.points, 0), r.gate_status, p_now
  from jsonb_to_record(p_day)
    as r(mode text, sleep_status text, slots_total int, slots_done int, points int, gate_status text)
  on conflict (user_id, day_date) do update set
    mode = excluded.mode,
    sleep_status = excluded.sleep_status,
    slots_total = excluded.slots_total,
    slots_done = excluded.slots_done,
    points = excluded.points,
    gate_status = excluded.gate_status,
    closed_at = excluded.closed_at
  where d.closed_at is null;
  if not found then
    return;
  end if;

  update public.sleep_logs
  set status = p_day ->> 'sleep_status'
  where user_id = p_user_id and day_date = p_day_date;

  insert into public.streaks (user_id, kind, habit_id, current, best, last_day)
  select p_user_id, s.kind, s.habit_id, s.current, s.best, s.last_day
  from jsonb_to_recordset(p_streaks)
    as s(kind text, habit_id uuid, current int, best int, last_day date)
  on conflict (user_id, kind, habit_id) do update set
    current = excluded.current,
    best = excluded.best,
    last_day = excluded.last_day;

  update public.weekend_bank
  set balance_minutes = p_bank_minutes, reset_day = p_bank_reset_day, updated_at = p_now
  where user_id = p_user_id;

  perform public.carry_over_tasks(p_user_id, p_day_date + 1);
end;
$$;
