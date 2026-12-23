-- Какие уведомления присылать и когда (rules/notify-prefs.ts): {"wake": false, "dailyAt": "09:00"}.
-- Чего нет — как по умолчанию. Какие ключи бывают, проверяет приложение.
alter table public.settings
  add column notify jsonb not null default '{}' check (jsonb_typeof(notify) = 'object');
