-- Клиент только читает свои строки. Все изменения идут через API с серверным
-- ключом: иначе отметку сна или таймер можно было бы подделать запросом к
-- Supabase напрямую, в обход окон и серверного времени.
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'settings', 'days', 'sleep_logs', 'focus_tasks',
    'game_bank', 'game_sessions', 'weekend_bank', 'emergency_unlocks',
    'habits', 'habit_logs', 'streaks', 'grace_days',
    'push_subscriptions', 'notification_log'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "own rows are readable" on public.%I
         for select to authenticated using ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end;
$$;
