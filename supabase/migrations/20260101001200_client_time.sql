-- Время действия на устройстве для отметок, сделанных без сети. Только справка:
-- правила считаются по серверному done_at.
alter table public.focus_tasks add column client_done_at timestamptz;
alter table public.habit_logs add column client_done_at timestamptz;
