-- Пропущенную ночь можно записать вручную: она видна в истории, но не засчитывается.
alter table public.sleep_logs
  drop constraint sleep_logs_source_check,
  add constraint sleep_logs_source_check check (source in ('button', 'shortcut', 'manual'));
