-- Что видят другие (rules/privacy.ts): {"habits": false}. Чего нет — видно, как раньше.
alter table public.settings
  add column privacy jsonb not null default '{}' check (jsonb_typeof(privacy) = 'object');

-- Себе и друзьям видно всегда, остальным — если человек это не закрыл.
create function public.shows(p_viewer uuid, p_person uuid, p_key text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_viewer = p_person
    or public.friend_status(p_viewer, p_person) = 'friends'
    or not exists (
      select 1 from public.settings s
      where s.user_id = p_person and s.privacy -> p_key = 'false'::jsonb
    );
$$;
revoke execute on function public.shows(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.shows(uuid, uuid, text) to service_role;

create or replace function public.people(
  p_viewer uuid, p_query text default '', p_person uuid default null
)
returns table (
  id uuid, name text, emoji text, photo text, bio text, blocked boolean, friend text
)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji,
    case when v.open then p.photo end, case when v.open then p.bio end,
    b.mine, public.friend_status(p_viewer, p.user_id)
  from public.profiles p
  cross join lateral (select public.shows(p_viewer, p.user_id, 'profile') as open) v
  cross join lateral (
    select exists (
      select 1 from public.blocks b where b.user_id = p_viewer and b.blocked_id = p.user_id
    ) as mine
  ) b
  where (p_person is null or p.user_id = p_person)
    and p.user_id is distinct from case when p_person is null then p_viewer end
    and p.name <> ''
    and public.is_confirmed(p.user_id)
    and position(lower(p_query) in lower(p.name)) > 0
    and not exists (
      select 1 from public.blocks b where b.user_id = p.user_id and b.blocked_id = p_viewer
    )
    -- Свою блокировку нужно найти, чтобы снять.
    and (p_person is not null or b.mine or public.shows(p_viewer, p.user_id, 'search'))
  order by p.name, p.created_at
  limit 50;
$$;

create or replace function public.friends_of(p_viewer uuid)
returns table (id uuid, name text, emoji text, photo text, friend text)
language sql
stable
set search_path = ''
as $$
  select p.user_id, p.name, p.emoji,
    case when public.shows(p_viewer, p.user_id, 'profile') then p.photo end, s.friend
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
