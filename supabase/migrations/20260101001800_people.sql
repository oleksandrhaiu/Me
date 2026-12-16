-- Люди: профиль, лента и личные сообщения. Клиент пишет и читает чужое только через
-- сервер. Что кому видно, решают функции ниже, а не код приложения.

alter table public.profiles
  add column name text not null default '' check (length(name) <= 40),
  add column emoji text check (length(emoji) <= 16),
  add column bio text check (length(bio) <= 200);

update public.profiles p
set name = left(trim(coalesce(u.raw_user_meta_data ->> 'name', '')), 40)
from auth.users u
where u.id = p.user_id;

-- Имя и часовой пояс приходят из формы регистрации.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  zone text := new.raw_user_meta_data ->> 'timezone';
begin
  if zone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then
    zone := 'Europe/Kyiv';
  end if;
  insert into public.profiles (user_id, timezone, name)
  values (new.id, zone, left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40));
  insert into public.settings (user_id) values (new.id);
  insert into public.weekend_bank (user_id) values (new.id);
  return new;
end;
$$;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  text text not null default '' check (length(text) <= 2000),
  share jsonb,
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  check (text <> '' or share is not null)
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_user_idx on public.posts (user_id, created_at desc);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  text text not null check (length(text) between 1 and 1000),
  created_at timestamptz not null default now(),
  hidden_at timestamptz
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_user_idx on public.post_comments (user_id, created_at);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  recipient_id uuid not null references public.profiles (user_id) on delete cascade,
  text text not null default '' check (length(text) <= 2000),
  share jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (text <> '' or share is not null),
  check (user_id <> recipient_id)
);
create index messages_sent_idx on public.messages (user_id, recipient_id, created_at desc);
create index messages_received_idx on public.messages (recipient_id, user_id, created_at desc);

create table public.blocks (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  blocked_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- Текст сохраняется отдельно: удалить сообщение и так уйти от жалобы нельзя.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  kind text not null check (kind in ('post', 'comment', 'message')),
  target_id uuid not null,
  author_id uuid references public.profiles (user_id) on delete set null,
  text text not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, target_id)
);

do $$
declare
  t text;
begin
  foreach t in array array['posts', 'post_likes', 'post_comments', 'messages', 'blocks', 'reports']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "own rows are readable" on public.%I
         for select to authenticated using ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end;
$$;

-- Блокировка действует в обе стороны.
create function public.can_see(p_viewer uuid, p_author uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select not exists (
    select 1 from public.blocks
    where (user_id = p_viewer and blocked_id = p_author)
       or (user_id = p_author and blocked_id = p_viewer)
  );
$$;

create function public.feed(
  p_viewer uuid,
  p_before timestamptz default null,
  p_author uuid default null,
  p_post uuid default null
)
returns table (
  id uuid, author_id uuid, author_name text, author_emoji text, text text, share jsonb,
  created_at timestamptz, hidden boolean, likes int, liked boolean, comments int
)
language sql
stable
set search_path = ''
as $$
  select p.id, p.user_id, a.name, a.emoji, p.text, p.share, p.created_at, p.hidden_at is not null,
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = p_viewer),
    (select count(*)::int from public.post_comments c
     where c.post_id = p.id and c.hidden_at is null and public.can_see(p_viewer, c.user_id))
  from public.posts p
  join public.profiles a on a.user_id = p.user_id
  where (p_before is null or p.created_at < p_before)
    and (p_author is null or p.user_id = p_author)
    and (p_post is null or p.id = p_post)
    -- Скрытую по жалобам запись видит только автор.
    and (p.hidden_at is null or p.user_id = p_viewer)
    and public.can_see(p_viewer, p.user_id)
  order by p.created_at desc
  limit 20;
$$;

create function public.comments_of(p_viewer uuid, p_post uuid)
returns table (
  id uuid, author_id uuid, author_name text, author_emoji text, text text, created_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select c.id, c.user_id, a.name, a.emoji, c.text, c.created_at
  from public.post_comments c
  join public.profiles a on a.user_id = c.user_id
  where c.post_id = p_post
    and exists (select 1 from public.feed(p_viewer, null, null, p_post))
    and (c.hidden_at is null or c.user_id = p_viewer)
    and public.can_see(p_viewer, c.user_id)
  order by c.created_at
  limit 200;
$$;

-- Функции записи возвращают 'ok' или причину отказа. Пределы защищают от спама.
create function public.add_post(p_user uuid, p_id uuid, p_text text, p_share jsonb)
returns text
language plpgsql
set search_path = ''
as $$
begin
  -- Запросы одного человека идут по очереди, иначе предел можно обойти пачкой.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  if not exists (select 1 from public.profiles where user_id = p_user and name <> '') then
    return 'name';
  end if;
  if (select count(*) from public.posts
      where user_id = p_user and created_at > now() - interval '1 hour') >= 10 then
    return 'often';
  end if;
  insert into public.posts (id, user_id, text, share) values (p_id, p_user, p_text, p_share);
  return 'ok';
end;
$$;

create function public.add_comment(p_user uuid, p_post uuid, p_id uuid, p_text text)
returns text
language plpgsql
set search_path = ''
as $$
begin
  -- Запросы одного человека идут по очереди, иначе предел можно обойти пачкой.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  if not exists (select 1 from public.profiles where user_id = p_user and name <> '') then
    return 'name';
  end if;
  if not exists (select 1 from public.feed(p_user, null, null, p_post)) then
    return 'missing';
  end if;
  if (select count(*) from public.post_comments
      where user_id = p_user and created_at > now() - interval '1 hour') >= 60 then
    return 'often';
  end if;
  insert into public.post_comments (id, post_id, user_id, text) values (p_id, p_post, p_user, p_text);
  return 'ok';
end;
$$;

-- 'first' — до этого непрочитанных от отправителя не было, значит нужно уведомление.
create function public.send_message(
  p_user uuid, p_recipient uuid, p_id uuid, p_text text, p_share jsonb
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  waiting boolean;
begin
  -- Запросы одного человека идут по очереди, иначе предел можно обойти пачкой.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  if not exists (select 1 from public.profiles where user_id = p_user and name <> '') then
    return 'name';
  end if;
  if p_user = p_recipient
     or not exists (select 1 from public.profiles where user_id = p_recipient)
     or not public.can_see(p_user, p_recipient) then
    return 'missing';
  end if;
  if (select count(*) from public.messages
      where user_id = p_user and created_at > now() - interval '1 minute') >= 30 then
    return 'often';
  end if;
  -- Написать первым можно двадцати новым людям в день, отвечать — сколько угодно.
  if not exists (
       select 1 from public.messages
       where (user_id = p_user and recipient_id = p_recipient)
          or (user_id = p_recipient and recipient_id = p_user)
     )
     and (
       select count(*) from (
         select recipient_id from public.messages
         where user_id = p_user
         group by recipient_id
         having min(created_at) > now() - interval '1 day'
       ) fresh
     ) >= 20 then
    return 'strangers';
  end if;
  waiting := exists (
    select 1 from public.messages
    where user_id = p_user and recipient_id = p_recipient and read_at is null
  );
  insert into public.messages (id, user_id, recipient_id, text, share)
  values (p_id, p_user, p_recipient, p_text, p_share);
  return case when waiting then 'ok' else 'first' end;
end;
$$;

create function public.conversations(p_viewer uuid)
returns table (
  peer_id uuid, peer_name text, peer_emoji text, text text, shared boolean, mine boolean,
  created_at timestamptz, unread int
)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select m.*, case when m.user_id = p_viewer then m.recipient_id else m.user_id end as peer
    from public.messages m
    where m.user_id = p_viewer or m.recipient_id = p_viewer
  ),
  last as (
    select distinct on (peer) * from mine order by peer, created_at desc
  )
  select l.peer, p.name, p.emoji, l.text, l.share is not null, l.user_id = p_viewer, l.created_at,
    (select count(*)::int from mine m
     where m.peer = l.peer and m.recipient_id = p_viewer and m.read_at is null)
  from last l
  join public.profiles p on p.user_id = l.peer
  where public.can_see(p_viewer, l.peer)
  order by l.created_at desc
  limit 100;
$$;

create function public.unread_messages(p_viewer uuid)
returns int
language sql
stable
set search_path = ''
as $$
  select count(*)::int from public.messages
  where recipient_id = p_viewer and read_at is null and public.can_see(p_viewer, user_id);
$$;

-- Последние сообщения переписки, от старых к новым.
create function public.messages_with(p_viewer uuid, p_peer uuid)
returns table (
  id uuid, mine boolean, text text, share jsonb, created_at timestamptz, read boolean
)
language sql
stable
set search_path = ''
as $$
  select * from (
    select m.id, m.user_id = p_viewer, m.text, m.share, m.created_at, m.read_at is not null
    from public.messages m
    where ((m.user_id = p_viewer and m.recipient_id = p_peer)
        or (m.user_id = p_peer and m.recipient_id = p_viewer))
      and public.can_see(p_viewer, p_peer)
    order by m.created_at desc
    limit 200
  ) recent
  order by created_at;
$$;

-- Пока почта не подтверждена, человека никто не видит: иначе поиск легко забить мусором.
create function public.is_confirmed(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users where id = p_user and email_confirmed_at is not null);
$$;

-- Без имени человека в поиске нет: он ещё ничего о себе не рассказал.
create function public.people(p_viewer uuid, p_query text default '', p_person uuid default null)
returns table (id uuid, name text, emoji text, bio text, blocked boolean)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji, p.bio,
    exists (select 1 from public.blocks b where b.user_id = p_viewer and b.blocked_id = p.user_id)
  from public.profiles p
  where (p_person is null or p.user_id = p_person)
    and p.user_id is distinct from case when p_person is null then p_viewer end
    and p.name <> ''
    and public.is_confirmed(p.user_id)
    and position(lower(p_query) in lower(p.name)) > 0
    -- Свою блокировку нужно видеть, чтобы снять. Того, кто заблокировал сам, не видно.
    and not exists (
      select 1 from public.blocks b where b.user_id = p.user_id and b.blocked_id = p_viewer
    )
  order by p.name, p.created_at
  limit 50;
$$;

-- Чем поделились в записи или сообщении, если смотрящему это видно.
create function public.shared_item(p_viewer uuid, p_kind text, p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case p_kind
    when 'post' then (select f.share from public.feed(p_viewer, null, null, p_id) f)
    when 'message' then (
      select m.share from public.messages m
      where m.id = p_id and (
        m.user_id = p_viewer
        or (m.recipient_id = p_viewer and public.can_see(p_viewer, m.user_id))
      )
    )
  end;
$$;

-- После жалоб трёх разных людей запись или комментарий скрываются до разбора.
create function public.report_content(p_user uuid, p_kind text, p_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_author uuid;
  v_text text;
  v_total int;
begin
  if p_kind = 'post' then
    select f.author_id, concat_ws(' ', nullif(f.text, ''), f.share::text) into v_author, v_text
    from public.feed(p_user, null, null, p_id) f;
  elsif p_kind = 'comment' then
    select c.user_id, c.text into v_author, v_text from public.post_comments c
    where c.id = p_id and public.can_see(p_user, c.user_id);
  elsif p_kind = 'message' then
    select m.user_id, concat_ws(' ', nullif(m.text, ''), m.share::text) into v_author, v_text
    from public.messages m where m.id = p_id and m.recipient_id = p_user;
  end if;
  if v_author is null or v_author = p_user then
    return 'missing';
  end if;

  insert into public.reports (user_id, kind, target_id, author_id, text)
  values (p_user, p_kind, p_id, v_author, v_text)
  on conflict (user_id, kind, target_id) do nothing;

  select count(*) into v_total from public.reports where kind = p_kind and target_id = p_id;
  if v_total >= 3 and p_kind = 'post' then
    update public.posts set hidden_at = now() where id = p_id and hidden_at is null;
  elsif v_total >= 3 and p_kind = 'comment' then
    update public.post_comments set hidden_at = now() where id = p_id and hidden_at is null;
  end if;
  return 'ok';
end;
$$;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'can_see', 'is_confirmed', 'feed', 'comments_of', 'add_post', 'add_comment', 'send_message',
        'conversations', 'unread_messages', 'messages_with', 'people', 'shared_item',
        'report_content'
      )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
