"use client";

import { monthName } from "@/components/habits/month";
import { Icon, ICONS } from "@/components/icon";
import { formatDay } from "@/components/today/format";
import { plural, t } from "@/lib/i18n";
import type { Activity } from "@/lib/rules/activity";
import { addDays } from "@/lib/rules/time";
import { useRemote } from "./remote";

/** На телефоне помещается столько последних недель, на экране шире — все. */
const PHONE_WEEKS = 17;
const TONES = ["bg-foreground/8", "bg-primary/30", "bg-primary/55", "bg-primary/80", "bg-primary"];
const SQUARE = "aspect-square rounded-[28%]";

/** Серии, выполнение привычек и квадратики, как на GitHub: чем больше сделал за день, тем ярче. */
export function ActivityCard({ activity }: { activity: Activity }) {
  const { tasks, habits, rate, start, levels } = activity;
  if (tasks === null && habits === null) {
    return <p className="text-sm text-muted">{t("Статистика скрыта")}</p>;
  }
  return (
    <>
      <div className="grid auto-cols-fr grid-flow-col gap-3">
        {tasks !== null && <Streak title={t("Задачи")} icon={ICONS.done} days={tasks} />}
        {habits !== null && <Streak title={t("Привычки")} icon={ICONS.repeat} days={habits} />}
      </div>
      {rate !== null && <Rate percent={rate} />}
      {levels && <Squares start={start} levels={levels} />}
    </>
  );
}

/** То же о себе в профиле. Без имени страницы человека ещё нет — тогда и показывать нечего. */
export function MyActivity({ id }: { id: string }) {
  const { data } = useRemote<{ activity: Activity | null }>(`/api/people/${id}`);
  if (!data?.activity) return null;
  return (
    <section aria-label={t("Статистика")} className="flex flex-col gap-3">
      <ActivityCard activity={data.activity} />
    </section>
  );
}

function Rate({ percent }: { percent: number }) {
  return (
    <section aria-label={t("Выполнение привычек")} className="card flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{t("Выполнение привычек")}</h2>
        <span className="text-2xl leading-none font-extrabold tabular-nums">{percent}%</span>
      </div>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-foreground/8">
        <span className="goal-bar block h-full rounded-full" style={{ width: `${percent}%` }} />
      </span>
      <p className="text-sm text-muted">{t("Все привычки за 30 дней")}</p>
    </section>
  );
}

function Streak({ title, icon, days }: { title: string; icon: string; days: number }) {
  return (
    <section aria-label={title} className="card flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 font-semibold text-muted">
        <Icon path={icon} className="size-4.5" />
        {title}
      </h2>
      <p className="flex items-center gap-1.5">
        <span
          className={`text-4xl leading-none font-extrabold tabular-nums ${days ? "" : "text-muted"}`}
        >
          {days}
        </span>
        {days > 0 && (
          <svg aria-hidden viewBox="0 0 24 24" className="size-7 text-streak" fill="currentColor">
            <path d="M12 3c.6 3.2 4.8 5.2 4.8 10a4.8 4.8 0 0 1-9.6 0c0-1.7.7-2.9 1.6-3.9.2 1.4.9 2.1 1.6 2.3C10 8.7 10.3 5.5 12 3Z" />
          </svg>
        )}
      </p>
      <p className="text-sm text-muted">
        {plural(days, "день подряд|дня подряд|дней подряд").replace(/^\d+ /, "")}
      </p>
    </section>
  );
}

function Squares({ start, levels }: { start: string; levels: number[] }) {
  const busy = levels.filter((level) => level > 0).length;
  const weeks = Array.from({ length: Math.ceil(levels.length / 7) }, (_, week) => ({
    monday: addDays(start, week * 7),
    days: levels.slice(week * 7, week * 7 + 7),
  }));
  const hidden = weeks.length - PHONE_WEEKS;

  return (
    <section aria-label={t("Активность")} className="card flex flex-col gap-3 p-4">
      <h2 className="font-semibold">{t("Активность")}</h2>
      {busy === 0 ? (
        <p className="text-sm text-muted">{t("Появится после первой задачи или привычки")}</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={t("За полгода: {0} с делами", plural(busy, "день|дня|дней"))}
            className="grid auto-cols-fr grid-flow-col gap-1"
          >
            {weeks.map(({ monday, days }, index) => {
              const month = monday.slice(0, 7);
              // Подпись — у первой недели месяца. В последних колонках ей уже не хватает места.
              const named =
                index > 0 &&
                index < weeks.length - 1 &&
                month !== weeks[index - 1].monday.slice(0, 7);
              return (
                <div
                  key={monday}
                  className={`flex min-w-0 flex-col gap-1 ${index < hidden ? "max-md:hidden" : ""}`}
                >
                  <span className="h-4 w-0 text-xs leading-4 whitespace-nowrap text-muted">
                    {named && monthName(month, { month: "short" })}
                  </span>
                  {days.map((level, day) => (
                    <span
                      key={day}
                      title={formatDay(addDays(monday, day))}
                      className={`${SQUARE} ${TONES[level]}`}
                    />
                  ))}
                </div>
              );
            })}
          </div>
          <p aria-hidden className="flex items-center justify-end gap-1 text-xs text-muted">
            <span className="mr-1">{t("Меньше")}</span>
            {TONES.map((tone) => (
              <span key={tone} className={`size-3 ${SQUARE} ${tone}`} />
            ))}
            <span className="ml-1">{t("Больше")}</span>
          </p>
        </>
      )}
    </section>
  );
}
