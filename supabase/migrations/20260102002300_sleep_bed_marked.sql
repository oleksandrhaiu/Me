-- Отбой отметил, а уснуть не вышло: bedtime_at переносят на позже, а здесь остаётся первая отметка.
-- По ней решают, засчитана ли ночь. null — отбой не переносили.
alter table public.sleep_logs
  add column bed_marked_at timestamptz;
