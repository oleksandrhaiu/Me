-- Порядок и видимость вкладок в делах, подобран ли сон.
alter table public.settings
  add column sidebar jsonb not null default '{}',
  add column sleep_tuned boolean not null default false;

-- Кто уже менял график, того больше не зовём его подбирать.
do $$
declare
  fresh public.settings;
begin
  for fresh in select * from public.settings loop
    update public.settings s
    set sleep_tuned = true
    where s.user_id = fresh.user_id
      and exists (
        select 1 from information_schema.columns c
        where c.table_schema = 'public' and c.table_name = 'settings'
          and c.column_name ~ '^(weekday|weekend)_(bed|wake)_(start|end)$'
          and split_part(c.column_default, '''', 2)::time
              <> (to_jsonb(fresh) ->> c.column_name)::time
      );
  end loop;
end;
$$;

-- Фото профиля и участие в рейтинге. По умолчанию очки и стрики не видит никто.
alter table public.profiles
  add column photo text check (length(photo) <= 200),
  add column in_rating boolean not null default false;

-- Дружба: строка появляется с заявкой, принята — когда заполнено accepted_at.
create table public.friendships (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  friend_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index friendships_friend_idx on public.friendships (friend_id);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;
grant all on public.friendships to service_role;
create policy "own rows are readable" on public.friendships
  for select to authenticated using ((select auth.uid()) = user_id);

-- 'friends', 'sent' (заявка от смотрящего), 'received' (заявка ему) или 'none'.
create function public.friend_status(p_viewer uuid, p_person uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select case
       when f.accepted_at is not null then 'friends'
       when f.user_id = p_viewer then 'sent'
       else 'received'
     end
     from public.friendships f
     where (f.user_id = p_viewer and f.friend_id = p_person)
        or (f.user_id = p_person and f.friend_id = p_viewer)
     order by f.accepted_at nulls last
     limit 1),
    'none'
  );
$$;

drop function public.feed(uuid, timestamptz, uuid, uuid);
create function public.feed(
  p_viewer uuid,
  p_before timestamptz default null,
  p_author uuid default null,
  p_post uuid default null
)
returns table (
  id uuid, author_id uuid, author_name text, author_emoji text, author_photo text, text text,
  share jsonb, created_at timestamptz, hidden boolean, likes int, liked boolean, comments int
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.user_id, a.name, a.emoji, a.photo, p.text, p.share, p.created_at,
    p.hidden_at is not null,
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = p_viewer),
    (select count(*)::int from public.post_comments c
     where c.post_id = p.id and c.hidden_at is null and public.can_see(p_viewer, c.user_id))
  from public.posts p
  join public.profiles a on a.user_id = p.user_id
  where (p_before is null or p.created_at < p_before)
    and (p_author is null or p.user_id = p_author)
    and (p_post is null or p.id = p_post)
    and (p.hidden_at is null or p.user_id = p_viewer)
    and public.can_see(p_viewer, p.user_id)
  order by p.created_at desc
  limit 20;
$$;

drop function public.comments_of(uuid, uuid);
create function public.comments_of(p_viewer uuid, p_post uuid)
returns table (
  id uuid, author_id uuid, author_name text, author_emoji text, author_photo text, text text,
  created_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select c.id, c.user_id, a.name, a.emoji, a.photo, c.text, c.created_at
  from public.post_comments c
  join public.profiles a on a.user_id = c.user_id
  where c.post_id = p_post
    and exists (select 1 from public.feed(p_viewer, null, null, p_post))
    and (c.hidden_at is null or c.user_id = p_viewer)
    and public.can_see(p_viewer, c.user_id)
  order by c.created_at
  limit 200;
$$;

drop function public.people(uuid, text, uuid);
create function public.people(p_viewer uuid, p_query text default '', p_person uuid default null)
returns table (
  id uuid, name text, emoji text, photo text, bio text, blocked boolean, friend text
)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji, p.photo, p.bio,
    exists (select 1 from public.blocks b where b.user_id = p_viewer and b.blocked_id = p.user_id),
    public.friend_status(p_viewer, p.user_id)
  from public.profiles p
  where (p_person is null or p.user_id = p_person)
    and p.user_id is distinct from case when p_person is null then p_viewer end
    and p.name <> ''
    and public.is_confirmed(p.user_id)
    and position(lower(p_query) in lower(p.name)) > 0
    and not exists (
      select 1 from public.blocks b where b.user_id = p.user_id and b.blocked_id = p_viewer
    )
  order by p.name, p.created_at
  limit 50;
$$;

-- Друзья и заявки: сначала те, кто ждёт ответа.
create function public.friends_of(p_viewer uuid)
returns table (id uuid, name text, emoji text, photo text, friend text)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji, p.photo, s.friend
  from public.profiles p
  cross join lateral (select public.friend_status(p_viewer, p.user_id) as friend) s
  where p.user_id in (
      select friend_id from public.friendships where user_id = p_viewer
      union
      select user_id from public.friendships where friend_id = p_viewer
    )
    and public.can_see(p_viewer, p.user_id)
  order by array_position(array['received', 'friends', 'sent'], s.friend), p.name;
$$;

-- Заявка. Если человек уже просил сам, дружба начинается сразу.
create function public.add_friend(p_user uuid, p_friend uuid)
returns text
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    least(p_user, p_friend)::text || greatest(p_user, p_friend)::text, 0));
  if not exists (select 1 from public.profiles where user_id = p_user and name <> '') then
    return 'name';
  end if;
  if p_user = p_friend or not exists (select 1 from public.people(p_user, '', p_friend))
     or not public.can_see(p_user, p_friend) then
    return 'missing';
  end if;
  update public.friendships set accepted_at = now()
  where user_id = p_friend and friend_id = p_user and accepted_at is null;
  if public.friend_status(p_user, p_friend) <> 'none' then
    return 'ok';
  end if;
  if (select count(*) from public.friendships
      where user_id = p_user and accepted_at is null) >= 50 then
    return 'often';
  end if;
  insert into public.friendships (user_id, friend_id) values (p_user, p_friend);
  return 'ok';
end;
$$;

-- Таблица по очкам закрытых дней. Только те, кто сам решил участвовать.
create function public.rating(p_viewer uuid, p_days int default null, p_friends boolean default false)
returns table (
  place int, id uuid, name text, emoji text, photo text, points int, streak int
)
language sql
stable
set search_path = ''
as $$
  select rank() over (order by t.points desc)::int, t.*
  from (
    select p.user_id, p.name, p.emoji, p.photo,
      coalesce((
        select sum(d.points)::int from public.days d
        where d.user_id = p.user_id and d.closed_at is not null
          and (p_days is null or d.day_date >= current_date - p_days)
      ), 0) as points,
      coalesce((
        select s.current from public.streaks s where s.user_id = p.user_id and s.kind = 'slots'
      ), 0) as streak
    from public.profiles p
    where p.in_rating and p.name <> ''
      and public.is_confirmed(p.user_id)
      and public.can_see(p_viewer, p.user_id)
      and (not p_friends or p.user_id = p_viewer
           or public.friend_status(p_viewer, p.user_id) = 'friends')
  ) t
  order by t.points desc, t.name
  limit 100;
$$;

-- Живые стрики участников. Названий привычек здесь нет: они личные.
create function public.streak_feed(p_viewer uuid)
returns table (id uuid, name text, emoji text, photo text, kind text, days int)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji, p.photo, s.kind, s.current
  from public.streaks s
  join public.profiles p on p.user_id = s.user_id
  where p.in_rating and p.name <> ''
    and s.kind in ('slots', 'sleep') and s.current >= 3
    and public.is_confirmed(p.user_id)
    and public.can_see(p_viewer, p.user_id)
  order by s.current desc, p.name
  limit 30;
$$;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'friend_status', 'feed', 'comments_of', 'people', 'friends_of', 'add_friend', 'rating',
        'streak_feed'
      )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- Файлы кладёт и удаляет только сервер. Картинки из заметок закрыты, фото профиля видны всем.
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values
      ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
      ('notes', 'notes', false, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;
