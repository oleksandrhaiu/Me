-- Очки и игры включает сам человек: на знакомстве или в настройках. У прежних аккаунтов режим не меняется.
alter table public.settings alter column points_mode set default 'tasks';
