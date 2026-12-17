-- Карты: этапы, темы и пункты, которые человек составляет сам.
create table public.roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 60),
  emoji text check (length(emoji) <= 16),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index roadmaps_user_idx on public.roadmaps (user_id);

-- Составные ключи не дают попасть в чужую карту и взять родителя из другой карты.
create table public.roadmap_nodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  roadmap_id uuid not null,
  parent_id uuid,
  title text not null check (length(title) between 1 and 80),
  note text check (length(note) <= 2000),
  position int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, roadmap_id),
  constraint roadmap_nodes_roadmap_fkey foreign key (roadmap_id, user_id)
    references public.roadmaps (id, user_id) on delete cascade,
  constraint roadmap_nodes_parent_fkey foreign key (parent_id, roadmap_id)
    references public.roadmap_nodes (id, roadmap_id) on delete cascade,
  constraint roadmap_nodes_not_own_parent check (parent_id <> id)
);
create index roadmap_nodes_roadmap_idx on public.roadmap_nodes (roadmap_id);
create index roadmap_nodes_parent_idx on public.roadmap_nodes (parent_id);
create index roadmap_nodes_user_idx on public.roadmap_nodes (user_id);

alter table public.roadmaps enable row level security;
alter table public.roadmap_nodes enable row level security;
revoke all on public.roadmaps, public.roadmap_nodes from anon, authenticated;
grant select on public.roadmaps, public.roadmap_nodes to authenticated;
grant all on public.roadmaps, public.roadmap_nodes to service_role;
create policy "own rows are readable" on public.roadmaps
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows are readable" on public.roadmap_nodes
  for select to authenticated using ((select auth.uid()) = user_id);

-- Новый порядок блоков одним запросом, чтобы он не сохранился наполовину.
create function public.order_roadmap_nodes(p_user_id uuid, p_ids uuid[])
returns void
language sql
set search_path = ''
as $$
  update public.roadmap_nodes n
  set position = o.place
  from unnest(p_ids) with ordinality as o (id, place)
  where n.id = o.id and n.user_id = p_user_id;
$$;
revoke execute on function public.order_roadmap_nodes(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.order_roadmap_nodes(uuid, uuid[]) to service_role;
