-- Решение «оставить с пометкой» для задачи, перенесённой трижды.
alter table public.focus_tasks add column keep_reason text;

-- Переносит незакрытые задачи прошлых дней на p_today. Один запрос, поэтому
-- повторный или параллельный вызов не создаёт дублей.
create function public.carry_over_tasks(p_user_id uuid, p_today date)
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
    (user_id, day_date, title, is_important, note, carried_from_date, carry_count, keep_reason, created_at)
  select user_id, p_today, title, is_important, note, day_date, carry_count + 1, keep_reason, created_at
  from carried;
$$;

revoke execute on function public.carry_over_tasks(uuid, date) from public, anon, authenticated;
grant execute on function public.carry_over_tasks(uuid, date) to service_role;
