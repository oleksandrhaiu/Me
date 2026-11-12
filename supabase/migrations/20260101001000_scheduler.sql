-- Раз в минуту pg_cron вызывает /api/cron/tick: он завершает сессии и шлёт уведомления.
-- Адрес приложения и секрет лежат в Vault под именами app_url и cron_secret.
-- Пока их нет, вызов ничего не делает.
create schema if not exists private;

create function private.call_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_url text;
  cron_secret text;
begin
  select decrypted_secret into app_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into cron_secret from vault.decrypted_secrets where name = 'cron_secret';
  if app_url is null or cron_secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(app_url, '/') || '/api/cron/tick',
    headers := jsonb_build_object('Authorization', 'Bearer ' || cron_secret),
    timeout_milliseconds := 20000
  );
end;
$$;

revoke execute on function private.call_tick() from public;

do $$
begin
  -- В тестах на PGlite планировщика нет.
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net;
  perform cron.schedule('me-tick', '* * * * *', 'select private.call_tick()');
  perform cron.schedule(
    'me-cron-cleanup',
    '0 1 * * *',
    $job$delete from cron.job_run_details where end_time < now() - interval '3 days'$job$
  );
end;
$$;
