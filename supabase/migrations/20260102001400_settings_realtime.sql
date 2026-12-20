-- Настройки меняются сразу на всех устройствах: открытые вкладки слушают свою строку settings
-- через Realtime (today/live-settings.ts). Чужие строки не придут: Realtime соблюдает RLS.
-- Публикация есть только в Supabase, в тестовой базе её нет.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.settings;
  end if;
end;
$$;
