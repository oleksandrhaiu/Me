-- Дни недели привычки: 1 — понедельник … 7 — воскресенье. null — каждый день.
alter table public.habits
  add column weekdays smallint[]
  check (
    weekdays is null
    or (cardinality(weekdays) between 1 and 6 and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[])
  );
