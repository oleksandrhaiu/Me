-- Сторону темы выбирает человек. Уже добавленные остаются там, где были: через одну.
alter table public.roadmap_nodes add column on_left boolean not null default false;

update public.roadmap_nodes n
set on_left = true
from (
  select t.id, row_number() over (partition by t.parent_id order by t.position, t.created_at) as place
  from public.roadmap_nodes t
  join public.roadmap_nodes stage on stage.id = t.parent_id and stage.parent_id is null
) topic
where topic.id = n.id and topic.place % 2 = 0;
