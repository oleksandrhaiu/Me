-- Совместные привычки. Привычки с одним circle_id — одна привычка у нескольких друзей: каждый
-- отмечает свою и получает свои очки, а участники видят название, отметку за день и стрик друг друга.
alter table public.habits add column circle_id uuid;
create index habits_circle_idx on public.habits (circle_id) where circle_id is not null;

-- Приглашение: user_id — кого позвали, from_id — кто позвал своей привычкой habit_id.
create table public.habit_invites (
  habit_id uuid not null references public.habits (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  from_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (habit_id, user_id),
  check (user_id <> from_id)
);
create index habit_invites_user_idx on public.habit_invites (user_id);
create index habit_invites_from_idx on public.habit_invites (from_id);
alter table public.habit_invites enable row level security;
revoke all on public.habit_invites from anon, authenticated;
grant select on public.habit_invites to authenticated;
grant all on public.habit_invites to service_role;
create policy "own rows are readable" on public.habit_invites
  for select to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = from_id);

-- Друзья в моих совместных привычках: отметили ли они её в этот день и сколько дней подряд.
create function public.habit_partners(p_viewer uuid, p_day date)
returns table (
  habit_id uuid, id uuid, name text, emoji text, photo text, done boolean, streak int
)
language sql
stable
set search_path = ''
as $$
  select mine.id, p.user_id, p.name, p.emoji, p.photo,
    exists (
      select 1 from public.habit_logs l where l.habit_id = theirs.id and l.day_date = p_day
    ),
    coalesce((
      select s.current from public.streaks s where s.kind = 'habit' and s.habit_id = theirs.id
    ), 0)
  from public.habits mine
  join public.habits theirs
    on theirs.circle_id = mine.circle_id and theirs.user_id <> mine.user_id and theirs.active
  join public.profiles p on p.user_id = theirs.user_id
  where mine.user_id = p_viewer and mine.active and mine.circle_id is not null
    and public.friend_status(p_viewer, theirs.user_id) = 'friends'
    and public.can_see(p_viewer, theirs.user_id)
  order by p.name;
$$;

-- Кто зовёт меня в свою привычку.
create function public.habit_invites_of(p_viewer uuid)
returns table (habit_id uuid, habit text, id uuid, name text, emoji text, photo text)
language sql
stable
set search_path = ''
as $$
  select i.habit_id, h.name, p.user_id, p.name, p.emoji, p.photo
  from public.habit_invites i
  join public.habits h on h.id = i.habit_id and h.active
  join public.profiles p on p.user_id = i.from_id
  where i.user_id = p_viewer
    and public.friend_status(p_viewer, i.from_id) = 'friends'
    and public.can_see(p_viewer, i.from_id)
  order by i.created_at;
$$;

-- Позвать друга. Больше восьми человек в одной привычке не бывает.
create function public.invite_to_habit(p_user uuid, p_habit uuid, p_friend uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_circle uuid;
begin
  select coalesce(h.circle_id, h.id) into v_circle
  from public.habits h where h.id = p_habit and h.user_id = p_user and h.active
  for update;
  if v_circle is null or public.friend_status(p_user, p_friend) <> 'friends' then
    return 'missing';
  end if;
  if exists (
    select 1 from public.habits h
    where h.circle_id = v_circle and h.user_id = p_friend and h.active
  ) then
    return 'ok';
  end if;
  if (select count(*) from public.habits h where h.circle_id = v_circle and h.active)
     + (select count(*) from public.habit_invites i
        join public.habits h on h.id = i.habit_id where h.circle_id = v_circle) >= 8 then
    return 'full';
  end if;
  update public.habits set circle_id = v_circle where id = p_habit;
  insert into public.habit_invites (habit_id, user_id, from_id)
  values (p_habit, p_friend, p_user)
  on conflict do nothing;
  return 'ok';
end;
$$;

-- Ответ на приглашение. Согласие добавляет человеку такую же привычку в тот же круг.
create function public.answer_habit_invite(p_user uuid, p_habit uuid, p_accept boolean, p_new uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_from uuid;
  v_circle uuid;
  v_name text;
begin
  delete from public.habit_invites
  where habit_id = p_habit and user_id = p_user
  returning from_id into v_from;
  if v_from is null then
    return 'missing';
  end if;
  if not p_accept then
    return 'ok';
  end if;
  select h.circle_id, h.name into v_circle, v_name
  from public.habits h where h.id = p_habit and h.active;
  if v_circle is null or public.friend_status(p_user, v_from) <> 'friends' then
    return 'missing';
  end if;
  if not exists (
    select 1 from public.habits h where h.circle_id = v_circle and h.user_id = p_user and h.active
  ) then
    insert into public.habits (id, user_id, name, circle_id)
    values (coalesce(p_new, gen_random_uuid()), p_user, v_name, v_circle);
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
        'habit_partners', 'habit_invites_of', 'invite_to_habit', 'answer_habit_invite'
      )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
