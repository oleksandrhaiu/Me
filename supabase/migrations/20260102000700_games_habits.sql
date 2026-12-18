-- Избранные игры стоят на полке первыми. Порядок — в каком их добавили.
alter table public.settings
  add column favorite_games text[] not null default '{}'
    check (cardinality(favorite_games) <= 40);

-- Привычку можно начать заново: история стирается, сила считается с этого дня.
alter table public.habits add column restarted_at timestamptz;

-- Время, напоминание и повтор у дела. Время — по часовому поясу профиля.
alter table public.focus_tasks
  add column due_time time,
  add column remind_minutes int check (remind_minutes in (0, 5, 15, 30, 60, 1440)),
  add column repeat text check (repeat in ('daily', 'weekdays', 'weekly', 'monthly')),
  add constraint focus_tasks_remind_time check (remind_minutes is null or due_time is not null);

-- То же, что раньше, но перенесённое дело помнит время, напоминание и повтор.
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
     carry_count, keep_reason, created_at, list_id, pinned, tags, parent_id, node_id,
     due_time, remind_minutes, repeat)
  select f.new_id, f.user_id, p_today, f.title, f.difficulty, f.priority, f.plan, f.note, f.day_date,
    f.carry_count + 1, f.keep_reason, f.created_at, f.list_id, f.pinned, f.tags,
    coalesce(p.new_id, f.parent_id), f.node_id, f.due_time, f.remind_minutes, f.repeat
  from fresh f
  left join fresh p on p.id = f.parent_id;
$$;

-- Где дело лежало до отметки: сделанное засчитывается сегодня, а показывается в своём разделе.
-- none — без даты.
alter table public.focus_tasks
  add column done_from text check (done_from ~ '^(none|\d{4}-\d{2}-\d{2})$');
