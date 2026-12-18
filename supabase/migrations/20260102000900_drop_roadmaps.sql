-- Карт больше нет: раздел убран вместе с данными. Дела, взятые с карт, остаются обычными делами.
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
     carry_count, keep_reason, created_at, list_id, pinned, tags, parent_id,
     due_time, remind_minutes, repeat)
  select f.new_id, f.user_id, p_today, f.title, f.difficulty, f.priority, f.plan, f.note, f.day_date,
    f.carry_count + 1, f.keep_reason, f.created_at, f.list_id, f.pinned, f.tags,
    coalesce(p.new_id, f.parent_id), f.due_time, f.remind_minutes, f.repeat
  from fresh f
  left join fresh p on p.id = f.parent_id;
$$;

alter table public.focus_tasks drop column node_id;
drop function public.order_roadmap_nodes(uuid, uuid[]);
drop table public.roadmap_nodes;
drop table public.roadmaps;
