-- С какого дня привычка действует и по какой включительно (rules/habit-days.ts).
-- starts_on null — с дня, когда завели. ends_on null — без срока.
alter table public.habits
  add column starts_on date,
  add column ends_on date,
  add constraint habits_dates_check
    check (ends_on is null or (starts_on is not null and ends_on >= starts_on));

-- Друг, принявший совместную привычку, получает и её срок. Начинает он со своего сегодня, а не с пропусков
-- за дни до приглашения. Срок уже вышел — привычка достаётся без него.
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
  v_schedule jsonb;
  v_link text;
  v_starts date;
  v_ends date;
  v_today date;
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
  select h.circle_id, h.name, h.weekdays, h.schedule, h.link, h.starts_on, h.ends_on
  into v_circle, v_name, v_weekdays, v_schedule, v_link, v_starts, v_ends
  from public.habits h where h.id = p_habit and h.active;
  if v_circle is null or public.friend_status(p_user, v_from) <> 'friends' then
    return 'missing';
  end if;
  select (now() at time zone p.timezone - p.day_close_time::interval)::date
  into v_today
  from public.profiles p where p.user_id = p_user;
  if v_ends < v_today then
    v_ends := null;
  end if;
  if v_ends is null and v_starts <= v_today then
    v_starts := null;
  end if;
  if not exists (
    select 1 from public.habits h where h.circle_id = v_circle and h.user_id = p_user and h.active
  ) then
    insert into public.habits
      (id, user_id, name, circle_id, weekdays, schedule, link, starts_on, ends_on)
    values (
      coalesce(p_new, gen_random_uuid()), p_user, v_name, v_circle, v_weekdays, v_schedule, v_link,
      case when v_starts is not null then greatest(v_starts, v_today) end, v_ends
    );
  end if;
  return 'ok';
end;
$$;

revoke execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) to service_role;
