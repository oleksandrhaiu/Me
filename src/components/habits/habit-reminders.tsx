"use client";

import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { MAX_TIMES_A_DAY } from "@/lib/rules/repeat";
import { Field, PILL } from "./form-parts";

const FIRST = "09:00";
const LAST = "23:00";

/** Следующее время: через два часа после последнего, но не за полночь. */
function nextTime(times: string[]): string {
  const last = times.toSorted().at(-1);
  if (!last) return FIRST;
  const next = `${String(Number(last.slice(0, 2)) + 2).padStart(2, "0")}:${last.slice(3)}`;
  const free = next <= LAST ? next : LAST;
  // Вечер уже занят — ищем любой свободный час.
  if (!times.includes(free)) return free;
  const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:30`);
  return hours.find((time) => !times.includes(time)) ?? FIRST;
}

/** Напоминания: каждое время — своя капсула, их сколько угодно. По порядку они встают при сохранении. */
export function HabitReminders({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <Field title={t("Напоминания")}>
      <div className="flex flex-wrap gap-1.5">
        {value.map((time, index) => (
          <span
            key={index}
            className="pop-in flex h-11 items-center rounded-full bg-primary/20 pr-1 pl-3.5 focus-within:ring-2 focus-within:ring-primary"
          >
            <input
              type="time"
              aria-label={t("Напоминание {0}", index + 1)}
              value={time}
              onChange={(event) =>
                event.target.value && onChange(value.with(index, event.target.value))
              }
              className="bg-transparent text-base font-semibold tabular-nums outline-none [&::-webkit-calendar-picker-indicator]:hidden"
            />
            <button
              type="button"
              aria-label={t("Убрать напоминание в {0}", time)}
              title={t("Убрать")}
              onClick={() => onChange(value.toSpliced(index, 1))}
              className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              <Icon path={ICONS.cross} className="size-3" />
            </button>
          </span>
        ))}
        {value.length < MAX_TIMES_A_DAY && (
          <button
            type="button"
            onClick={() => onChange([...value, nextTime(value)])}
            className={`${PILL} flex h-11 items-center gap-1.5`}
          >
            <Icon path={ICONS.plus} />
            {value.length === 0 ? t("Напомнить") : t("Ещё")}
          </button>
        )}
      </div>
    </Field>
  );
}
