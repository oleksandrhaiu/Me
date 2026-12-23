-- Цвет привычки — тот же набор, что у списков (rules/list-color.ts), null — цвет «сделано».
-- part — время дня, на которое делится список, null — любое.
alter table public.habits
  add column color text
    check (color in ('violet', 'blue', 'teal', 'green', 'amber', 'coral', 'rose', 'slate')),
  add column part text check (part in ('morning', 'day', 'evening'));

-- Заметка к дню привычки: «5 км, легко». Видит только хозяин, на стрик и очки не влияет.
create table public.habit_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  day_date date not null,
  note text not null check (char_length(note) between 1 and 200),
  primary key (habit_id, day_date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index habit_notes_user_day_idx on public.habit_notes (user_id, day_date);
alter table public.habit_notes enable row level security;
revoke all on public.habit_notes from anon, authenticated;
grant select on public.habit_notes to authenticated;
grant all on public.habit_notes to service_role;
create policy "own rows are readable" on public.habit_notes
  for select to authenticated using ((select auth.uid()) = user_id);

-- Друг получает привычку с тем же цветом. Время дня каждый выбирает себе сам.
create or replace function public.answer_habit_invite(p_user uuid, p_habit uuid, p_accept boolean, p_new uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_from uuid;
  v_circle uuid;
  v_name text;
  v_emoji text;
  v_color text;
  v_goal int;
  v_unit text;
  v_step int;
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
  select h.circle_id, h.name, h.emoji, h.color, h.goal, h.unit, h.step, h.weekdays, h.schedule, h.link, h.starts_on, h.ends_on
  into v_circle, v_name, v_emoji, v_color, v_goal, v_unit, v_step, v_weekdays, v_schedule, v_link, v_starts, v_ends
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
      (id, user_id, name, emoji, color, goal, unit, step, circle_id, weekdays, schedule, link, starts_on, ends_on)
    values (
      coalesce(p_new, gen_random_uuid()), p_user, v_name, v_emoji, v_color, v_goal, v_unit, v_step, v_circle,
      v_weekdays, v_schedule, v_link,
      case when v_starts is not null then greatest(v_starts, v_today) end, v_ends
    );
  end if;
  return 'ok';
end;
$$;

revoke execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.answer_habit_invite(uuid, uuid, boolean, uuid) to service_role;
