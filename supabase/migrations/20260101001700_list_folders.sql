-- Папки для списков и эмодзи вместо значка.
create table public.list_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 60),
  emoji text check (length(emoji) <= 16),
  created_at timestamptz not null default now()
);
create index list_folders_user_idx on public.list_folders (user_id);

alter table public.list_folders enable row level security;
revoke all on public.list_folders from anon, authenticated;
grant select on public.list_folders to authenticated;
grant all on public.list_folders to service_role;
create policy "own rows are readable" on public.list_folders
  for select to authenticated using ((select auth.uid()) = user_id);

-- Удаление папки списки не трогает.
alter table public.task_lists
  add column emoji text check (length(emoji) <= 16),
  add column folder_id uuid references public.list_folders (id) on delete set null;
create index task_lists_folder_idx on public.task_lists (folder_id);
