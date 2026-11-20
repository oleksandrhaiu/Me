-- Сессия получает ровно столько минут, сколько разрешил сервер: в один день
-- могут сложиться обычный, штрафной и экстренный лимиты.
drop function public.start_game_session(uuid, date, text, int, timestamptz);

create function public.start_game_session(
  p_user_id uuid,
  p_day_date date,
  p_source text,
  p_minutes int,
  p_now timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  bank_id uuid;
begin
  if p_minutes <= 0 or exists (
    select 1 from public.game_sessions where user_id = p_user_id and ended_at is null
  ) then
    return;
  end if;

  insert into public.game_bank as b (user_id, day_date, source, granted_minutes)
  values (p_user_id, p_day_date, p_source, p_minutes)
  on conflict (user_id, day_date, source)
    do update set granted_minutes = b.used_minutes + excluded.granted_minutes
  returning b.id into bank_id;

  insert into public.game_sessions (user_id, bank_id, started_at, planned_minutes)
  values (p_user_id, bank_id, p_now, p_minutes)
  on conflict (user_id) where ended_at is null do nothing;
end;
$$;

-- Банк обнуляется при наступлении дня, а не в произвольный момент.
alter table public.weekend_bank drop column reset_at;
alter table public.weekend_bank add column reset_day date;

alter table public.emergency_unlocks
  add column day_date date not null,
  add unique (user_id, day_date);

-- Экстренная разблокировка: проверка лимита, списание цены и запись в историю
-- одним действием. Возвращает false, если лимит месяца исчерпан.
create function public.emergency_unlock(
  p_user_id uuid,
  p_day_date date,
  p_reason text,
  p_granted_minutes int,
  p_monthly_limit int,
  p_bank_cost_percent int,
  p_resets_streak boolean,
  p_now timestamptz
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  balance int;
  bank_cost int;
  streak_cost int := 0;
begin
  -- Блокировка строки банка выстраивает параллельные запросы в очередь.
  select balance_minutes into balance from public.weekend_bank
  where user_id = p_user_id
  for update;

  if (
    select count(*) from public.emergency_unlocks
    where user_id = p_user_id
      and date_trunc('month', day_date::timestamp) = date_trunc('month', p_day_date::timestamp)
  ) >= p_monthly_limit then
    return false;
  end if;

  bank_cost := ceil(balance * p_bank_cost_percent / 100.0);
  if p_resets_streak then
    select current into streak_cost from public.streaks
    where user_id = p_user_id and kind = 'slots';
  end if;

  insert into public.emergency_unlocks
    (user_id, day_date, at, reason, cost_streak, cost_bank_minutes, granted_minutes)
  values
    (p_user_id, p_day_date, p_now, p_reason, coalesce(streak_cost, 0), bank_cost, p_granted_minutes)
  on conflict (user_id, day_date) do nothing;
  if not found then
    return true; -- Сегодня уже разблокировано, второй раз цену не берём.
  end if;

  update public.weekend_bank
  set balance_minutes = balance_minutes - bank_cost, updated_at = p_now
  where user_id = p_user_id;
  if p_resets_streak then
    update public.streaks set current = 0 where user_id = p_user_id and kind = 'slots';
  end if;
  return true;
end;
$$;

-- Записывает итог дня, посчитанный сервером, и переносит задачи на следующий день.
-- Уже закрытый день не меняется, поэтому повторный вызов безопасен.
create function public.close_day(
  p_user_id uuid,
  p_day_date date,
  p_day jsonb,
  p_streaks jsonb,
  p_bank_minutes int,
  p_bank_reset_day date,
  p_now timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.days as d
    (user_id, day_date, mode, sleep_status, slots_total, slots_done, gate_status, closed_at)
  select p_user_id, p_day_date, r.mode, r.sleep_status, r.slots_total, r.slots_done, r.gate_status, p_now
  from jsonb_to_record(p_day)
    as r(mode text, sleep_status text, slots_total int, slots_done int, gate_status text)
  on conflict (user_id, day_date) do update set
    mode = excluded.mode,
    sleep_status = excluded.sleep_status,
    slots_total = excluded.slots_total,
    slots_done = excluded.slots_done,
    gate_status = excluded.gate_status,
    closed_at = excluded.closed_at
  where d.closed_at is null;
  if not found then
    return;
  end if;

  update public.sleep_logs
  set status = p_day ->> 'sleep_status'
  where user_id = p_user_id and day_date = p_day_date;

  insert into public.streaks (user_id, kind, habit_id, current, best, last_day)
  select p_user_id, s.kind, s.habit_id, s.current, s.best, s.last_day
  from jsonb_to_recordset(p_streaks)
    as s(kind text, habit_id uuid, current int, best int, last_day date)
  on conflict (user_id, kind, habit_id) do update set
    current = excluded.current,
    best = excluded.best,
    last_day = excluded.last_day;

  update public.weekend_bank
  set balance_minutes = p_bank_minutes, reset_day = p_bank_reset_day, updated_at = p_now
  where user_id = p_user_id;

  perform public.carry_over_tasks(p_user_id, p_day_date + 1);
end;
$$;

revoke execute on function
  public.start_game_session(uuid, date, text, int, timestamptz),
  public.emergency_unlock(uuid, date, text, int, int, int, boolean, timestamptz),
  public.close_day(uuid, date, jsonb, jsonb, int, date, timestamptz)
  from public, anon, authenticated;
grant execute on function
  public.start_game_session(uuid, date, text, int, timestamptz),
  public.emergency_unlock(uuid, date, text, int, int, int, boolean, timestamptz),
  public.close_day(uuid, date, jsonb, jsonb, int, date, timestamptz)
  to service_role;
