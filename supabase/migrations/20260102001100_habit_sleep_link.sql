-- Привычка, связанная со сном: wake — подъём вовремя, sleep — и отбой, и подъём вовремя.
alter table public.habits drop constraint if exists habits_link_check;
alter table public.habits add constraint habits_link_check check (link in ('wake', 'sleep'));

-- Друг, принявший совместную привычку, получает её с теми же днями и той же связью со сном.
create or replace function public.answer_habit_invite(p_user uuid, p_habit uuid, p_accept boolean, p_new uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_from uuid;
  v_circle uuid;
  v_name text;
  v_weekdays smallint[];
  v_link text;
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
  select h.circle_id, h.name, h.weekdays, h.link into v_circle, v_name, v_weekdays, v_link
  from public.habits h where h.id = p_habit and h.active;
  if v_circle is null or public.friend_status(p_user, v_from) <> 'friends' then
    return 'missing';
  end if;
  if not exists (
    select 1 from public.habits h where h.circle_id = v_circle and h.user_id = p_user and h.active
  ) then
    insert into public.habits (id, user_id, name, circle_id, weekdays, link)
    values (coalesce(p_new, gen_random_uuid()), p_user, v_name, v_circle, v_weekdays, v_link);
  end if;
  return 'ok';
end;
$$;

revoke execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) to service_role;
