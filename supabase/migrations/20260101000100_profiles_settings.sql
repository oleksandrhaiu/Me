-- Профиль и параметры правил. Значения по умолчанию взяты из плана MVP.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'Europe/Kyiv',
  day_close_time time not null default '04:00',
  api_token_hash text unique,
  created_at timestamptz not null default now()
);

create table public.settings (
  user_id uuid primary key references auth.users (id) on delete cascade,

  -- Окна сна. Если конец окна меньше начала, окно переходит через полночь.
  weekday_bed_start time not null default '22:30',
  weekday_bed_end time not null default '00:30',
  weekday_wake_start time not null default '06:30',
  weekday_wake_end time not null default '08:30',
  weekend_bed_start time not null default '22:30',
  weekend_bed_end time not null default '01:30',
  weekend_wake_start time not null default '06:30',
  weekend_wake_end time not null default '10:30',
  min_sleep_minutes int not null default 420 check (min_sleep_minutes between 0 and 1440),

  -- Список слотов фокуса фиксируется после этого времени.
  tasks_lock_time time not null default '12:00',

  -- Игровые лимиты.
  weekday_limit_minutes int not null default 120 check (weekday_limit_minutes >= 0),
  weekend_limit_minutes int not null default 120 check (weekend_limit_minutes >= 0),
  penalty_enabled boolean not null default true, -- false: полный запрет вместо штрафного сеанса
  penalty_limit_minutes int not null default 45 check (penalty_limit_minutes >= 0),
  sick_day_grants_bank boolean not null default true,
  habit_bonus_minutes int not null default 15 check (habit_bonus_minutes >= 0),

  -- Экстренный разблокировщик и щадящие дни.
  emergency_limit_minutes int not null default 60 check (emergency_limit_minutes >= 0),
  emergency_monthly_limit int not null default 2 check (emergency_monthly_limit >= 0),
  emergency_resets_streak boolean not null default true,
  emergency_bank_cost_percent int not null default 50
    check (emergency_bank_cost_percent between 0 and 100),
  grace_monthly_limit int not null default 2 check (grace_monthly_limit >= 0),

  updated_at timestamptz not null default now()
);
