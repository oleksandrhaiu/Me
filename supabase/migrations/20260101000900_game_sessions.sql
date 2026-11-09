-- Сессия списывает минуты из банка того дня, когда началась, даже если
-- закончилась уже после закрытия дня.
alter table public.game_sessions
  add column bank_id uuid not null references public.game_bank (id) on delete cascade;

-- Начинает сессию на весь остаток банка. Если сессия уже идёт или банк пуст,
-- ничего не делает: повторное нажатие безопасно.
create function public.start_game_session(
  p_user_id uuid,
  p_day_date date,
  p_source text,
  p_granted_minutes int,
  p_now timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  bank public.game_bank;
begin
  insert into public.game_bank as b (user_id, day_date, source, granted_minutes)
  values (p_user_id, p_day_date, p_source, p_granted_minutes)
  on conflict (user_id, day_date, source)
    do update set granted_minutes = greatest(excluded.granted_minutes, b.used_minutes)
  returning * into bank;

  if bank.granted_minutes > bank.used_minutes then
    insert into public.game_sessions (user_id, bank_id, started_at, planned_minutes)
    values (p_user_id, bank.id, p_now, bank.granted_minutes - bank.used_minutes)
    on conflict (user_id) where ended_at is null do nothing;
  end if;
end;
$$;

-- Завершает идущую сессию, если её время вышло или пользователь остановил её сам.
-- Начатая минута считается целиком.
create function public.finish_game_session(p_user_id uuid, p_now timestamptz, p_manual boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  session public.game_sessions;
  bank public.game_bank;
  ends_at timestamptz;
  finished_at timestamptz;
begin
  select * into session from public.game_sessions
  where user_id = p_user_id and ended_at is null
  for update;
  if not found then
    return;
  end if;

  ends_at := session.started_at + make_interval(mins => session.planned_minutes);
  if p_now < ends_at and not p_manual then
    return;
  end if;
  finished_at := greatest(least(p_now, ends_at), session.started_at);

  update public.game_bank
  set used_minutes = least(
    granted_minutes,
    used_minutes + ceil(extract(epoch from finished_at - session.started_at) / 60)::int
  )
  where id = session.bank_id
  returning * into bank;

  update public.game_sessions
  set ended_at = finished_at,
      ended_reason = case
        when p_now < ends_at then 'manual'
        when bank.used_minutes >= bank.granted_minutes then 'bank_empty'
        else 'timer'
      end
  where id = session.id;
end;
$$;

revoke execute on function public.start_game_session(uuid, date, text, int, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.finish_game_session(uuid, timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.start_game_session(uuid, date, text, int, timestamptz)
  to service_role;
grant execute on function public.finish_game_session(uuid, timestamptz, boolean)
  to service_role;

-- Текст нужен, чтобы показать уведомление и внутри приложения.
alter table public.notification_log
  add column title text not null default '',
  add column body text not null default '';
