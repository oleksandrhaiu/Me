-- Список дел без ограничений по числу и времени: приоритет, любая дата или «без даты».
alter table public.focus_tasks
  add column priority int not null default 0 check (priority between 0 and 3),
  alter column day_date drop not null,
  -- Сделанное дело всегда относится к дню, когда его закрыли.
  add check (status = 'open' or day_date is not null);

alter table public.days
  drop constraint days_slots_total_check,
  add constraint days_slots_total_check check (slots_total >= 0);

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
    (user_id, day_date, title, difficulty, priority, plan, note, carried_from_date,
     carry_count, keep_reason, created_at)
  select user_id, p_today, title, difficulty, priority, plan, note, day_date,
    carry_count + 1, keep_reason, created_at
  from carried;
$$;

-- Важность теперь выражают приоритет и сложность, заметка больше не обязательна.
alter table public.focus_tasks drop column is_important;
