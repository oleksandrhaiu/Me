-- Холст: место блока, куда его поставил человек. У этапа — на карте, у остальных — от своего
-- родителя, поэтому вложенное едет вместе с ним. Пусто — место выбирает раскладка.
alter table public.roadmap_nodes
  add column x int check (x between -100000 and 100000),
  add column y int check (y between -100000 and 100000),
  add constraint roadmap_nodes_place check ((x is null) = (y is null));

-- Вкладка в делах, собранная из карты, и блок, из которого взято дело.
alter table public.roadmaps
  add column list_id uuid references public.task_lists (id) on delete set null;
alter table public.focus_tasks
  add column node_id uuid references public.roadmap_nodes (id) on delete set null;
create index roadmaps_list_idx on public.roadmaps (list_id);
create index focus_tasks_node_idx on public.focus_tasks (node_id);

-- То же, что раньше, но перенесённое дело помнит и свой блок на карте.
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
     carry_count, keep_reason, created_at, list_id, pinned, tags, parent_id, node_id)
  select f.new_id, f.user_id, p_today, f.title, f.difficulty, f.priority, f.plan, f.note, f.day_date,
    f.carry_count + 1, f.keep_reason, f.created_at, f.list_id, f.pinned, f.tags,
    coalesce(p.new_id, f.parent_id), f.node_id
  from fresh f
  left join fresh p on p.id = f.parent_id;
$$;
