-- Важность блока и развилка: два соседних этапа с общим pair_id стоят рядом.
alter table public.roadmap_nodes
  add column level text check (level in ('core', 'later', 'optional')),
  add column pair_id uuid,
  add constraint roadmap_nodes_pair_stages check (pair_id is null or parent_id is null);
