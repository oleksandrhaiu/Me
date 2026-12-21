"use client";

import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Segments } from "@/components/segments";
import { checkLocked, linkedTitle, LINKS, SleepParts } from "@/components/habits/habit-sleep";
import { Overview } from "@/components/overview";
import { formatDays } from "@/components/people/streak";
import { reload, useRemote } from "@/components/people/remote";
import { CAPS } from "@/components/chart";
import { dateLocale, t } from "@/lib/i18n";
import type { Together } from "@/lib/people/types";
import { isHabitDay } from "@/lib/rules/habit-days";
import { habitStats } from "@/lib/rules/habit-stats";
import { withoutHabit } from "@/lib/rules/optimistic";
import type { HabitDetails } from "@/lib/today/habits";
import type { TodayHabit } from "@/lib/today/types";
import { HabitCheck } from "./habit-check";
import { PartnerFaces, TogetherDialog } from "./habit-together";
import { useToday } from "./today-provider";
import { weekdayNames, weekdaysLabel, WeekdayPicker } from "./weekdays";

/** Карточка привычки: отметка, сила, серии, календарь, дни недели и редкие действия. */
export function HabitDetail({
  habit,
  together,
  onClose,
}: {
  habit: TodayHabit;
  together?: Together;
  onClose: () => void;
}) {
  const { state, act, send } = useToday();
  const path = `/api/habits/${habit.id}`;
  const { data } = useRemote<HabitDetails>(path);
  const [asking, setAsking] = useState<"reset" | "together" | "delete" | null>(null);
  const [name, setName] = useState(habit.name);

  // Сегодняшняя отметка уже в состоянии дня, раньше ответа сервера.
  const days = data
    ? habit.done
      ? [...new Set([...data.days, state.dayDate])]
      : data.days.filter((day) => day !== state.dayDate)
    : [];
  // Пока данные едут — те же графики, только пустые: экран не прыгает.
  const stats = habitStats(days, state.dayDate, data?.since ?? state.dayDate, habit.weekdays);
  const loading = !data;

  async function check() {
    await send("POST", `${path}/check`, { done: !habit.done });
    await reload(path);
  }

  function rename() {
    const next = name.trim();
    if (!next || next === habit.name) return setName(habit.name);
    act("PATCH", path, { name: next }, (current) => ({
      ...current,
      habits: current.habits.map((item) => (item.id === habit.id ? { ...item, name: next } : item)),
    }));
  }

  function setDays(weekdays: number[] | null) {
    act("PATCH", path, { weekdays }, (current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === habit.id
          ? { ...item, weekdays, rest: !isHabitDay(weekdays, current.dayDate) }
          : item,
      ),
    }));
  }

  function archive() {
    act("PATCH", path, { active: false }, withoutHabit(habit.id));
    void reload("/api/habits/archived");
    onClose();
  }

  function remove() {
    setAsking(null);
    act("DELETE", path, undefined, withoutHabit(habit.id));
    onClose();
  }

  async function reset() {
    setAsking(null);
    await send("PATCH", path, { reset: true }, (current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === habit.id ? { ...item, done: false, streak: 0, best: 0 } : item,
      ),
    }));
    await reload(path);
  }

  const month = new Intl.DateTimeFormat(dateLocale(), { month: "short", timeZone: "UTC" });
  const most = Math.max(1, ...(stats?.weekdays ?? []));
  const partners = together?.partners[habit.id];

  return (
    <div className="screen-in flex min-h-full flex-col gap-7 p-5 md:px-8">
      <div className="-mx-2 flex items-center gap-1">
        <button
          type="button"
          aria-label={t("Закрыть")}
          title={t("Закрыть")}
          onClick={onClose}
          className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
        >
          <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
        </button>
        <span className="text-sm font-semibold text-muted">{t("Привычка")}</span>
        {partners && (
          <span className="ml-auto">
            <PartnerFaces partners={partners} />
          </span>
        )}
      </div>

      <div className="-ml-2 flex items-center gap-1">
        <button
          type="button"
          aria-pressed={habit.done}
          aria-label={habit.done ? t("Снять отметку") : t("Отметить сегодня")}
          title={linkedTitle(habit)}
          disabled={checkLocked(habit)}
          onClick={() => void check()}
          className="grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-35"
        >
          <HabitCheck done={habit.done} />
        </button>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={rename}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          aria-label={t("Название привычки")}
          maxLength={60}
          className="min-w-0 flex-1 rounded-control bg-transparent px-2 py-1 text-2xl font-bold outline-none focus:bg-white/6"
        />
      </div>

      <section aria-label={t("Дни недели")} className="-mt-2 flex flex-col gap-2.5">
        <p className="text-sm text-muted">{weekdaysLabel(habit.weekdays)}</p>
        <WeekdayPicker value={habit.weekdays} onChange={setDays} />
      </section>

      <section aria-label={t("Как отмечать")} className="flex flex-col gap-2.5">
        <Segments
          label={t("Как отмечать")}
          options={LINKS.map(({ key, label }) => ({ key, label: label() }))}
          value={habit.link ?? "none"}
          onChange={(key) => {
            const link = key === "none" ? null : key;
            act("PATCH", path, { link }, (current) => ({
              ...current,
              habits: current.habits.map((item) =>
                item.id === habit.id ? { ...item, link } : item,
              ),
            }));
          }}
          className="self-start"
        />
        <p className="text-sm text-muted">
          {LINKS.find(({ key }) => key === (habit.link ?? "none"))?.note()}
        </p>
        {habit.link && <SleepParts link={habit.link} className="text-sm" />}
      </section>

      <div className={`flex flex-col gap-7 transition-opacity ${loading ? "opacity-50" : ""}`}>
        {!loading && stats.total === 0 && (
          <p className="-mb-3 text-sm text-muted">
            {t("Отметь первый день — тут начнут расти календарь и графики")}
          </p>
        )}
        <>
          <Overview
            items={[
              [t("Сила за 30 дней"), `${Math.round(stats.strength * 100)}%`],
              [t("Подряд"), formatDays(habit.streak)],
              [t("Рекорд"), formatDays(Math.max(habit.best, stats.bestRun))],
              [t("Всего раз"), stats.total],
            ]}
          />

          <section aria-label={t("Календарь")} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{t("Календарь")}</h2>
            <div className="flex gap-1.5">
              <div className="grid grid-rows-7 gap-1 pt-5.5 pb-0.5 text-[0.65rem] leading-3 text-muted">
                {weekdayNames().map((day, index) => (
                  <span key={day} className={index % 2 ? "" : "invisible"}>
                    {day}
                  </span>
                ))}
              </div>
              <div className="flex min-w-0 flex-1 justify-between gap-1 overflow-x-auto p-0.5">
                {stats.weeks.map((week, index) => {
                  const first = week[0].day;
                  const label =
                    index === 0 || first.slice(5, 7) !== stats.weeks[index - 1][0].day.slice(5, 7)
                      ? month.format(new Date(`${first}T00:00:00Z`))
                      : "";
                  return (
                    <div key={first} className="flex flex-col gap-1">
                      <span className="h-4 text-[0.65rem] whitespace-nowrap text-muted">
                        {label}
                      </span>
                      {week.map(({ day, done }) => (
                        <span
                          key={day}
                          title={day}
                          className={`size-3 rounded-[3px] ${
                            done
                              ? "bg-success"
                              : done === false
                                ? "bg-white/8"
                                : day <= state.dayDate
                                  ? "bg-white/3"
                                  : ""
                          } ${day === state.dayDate ? "ring-1 ring-foreground/60" : ""}`}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section aria-label={t("По дням недели")} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{t("По дням недели")}</h2>
            <div className="flex h-28 items-end gap-2">
              {stats.weekdays.map((count, index) => (
                <div
                  key={index}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-xs text-muted tabular-nums">{count || ""}</span>
                  <span
                    className={`w-full max-w-7 rounded-full ${count ? CAPS.primary : "bg-white/6"}`}
                    style={{ height: `${Math.max(6, (count / most) * 100)}%` }}
                  />
                  <span className="text-xs text-muted">{weekdayNames()[index]}</span>
                </div>
              ))}
            </div>
          </section>
          <section aria-label={t("По неделям")} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{t("По неделям")}</h2>
            <div className="flex h-24 items-end gap-1">
              {stats.weeks.slice(-12).map((week) => {
                const count = week.filter(({ done }) => done).length;
                return (
                  <span
                    key={week[0].day}
                    title={`${week[0].day}: ${count}/7`}
                    className={`flex-1 rounded-t-md rounded-b-sm ${count ? CAPS.primary : "bg-white/6"}`}
                    style={{ height: `${Math.max(6, (count / 7) * 100)}%` }}
                  />
                );
              })}
            </div>
          </section>
        </>
      </div>

      <div className="mt-auto flex flex-wrap gap-2 border-t border-white/6 pt-4">
        {together && (
          <button
            type="button"
            onClick={() => setAsking("together")}
            className="btn inline-flex items-center gap-2 px-3 py-2 text-sm"
          >
            <Icon path={ICONS.people} className="size-4.5" />
            {t("С друзьями")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setAsking("reset")}
          className="btn inline-flex items-center gap-2 px-3 py-2 text-sm"
        >
          {t("Начать заново")}
        </button>
        <button
          type="button"
          onClick={archive}
          className="btn inline-flex items-center gap-2 px-3 py-2 text-sm"
        >
          <Icon path={ICONS.archive} className="size-4.5" />
          {t("В архив")}
        </button>
        <button
          type="button"
          onClick={() => setAsking("delete")}
          className="btn inline-flex items-center gap-2 px-3 py-2 text-sm text-danger"
        >
          {t("Удалить")}
        </button>
      </div>

      {asking === "reset" && (
        <Modal title={t("Начать «{0}» заново?", habit.name)} onClose={() => setAsking(null)}>
          <p className="mt-2 text-muted">
            {t("Сотрутся все отметки, стрик и рекорд. Очки за прошлые дни останутся.")}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(null)} className="btn flex-1 py-3">
              {t("Оставить")}
            </button>
            <button
              type="button"
              onClick={() => void reset()}
              className="btn flex-1 py-3 text-danger"
            >
              {t("Начать заново")}
            </button>
          </div>
        </Modal>
      )}
      {asking === "delete" && (
        <Modal title={t("Удалить «{0}»?", habit.name)} onClose={() => setAsking(null)}>
          <p className="mt-2 text-muted">
            {t("Привычка исчезнет вместе с отметками и стриком. Очки за прошлые дни останутся.")}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(null)} className="btn flex-1 py-3">
              {t("Оставить")}
            </button>
            <button type="button" onClick={remove} className="btn flex-1 py-3 text-danger">
              {t("Удалить")}
            </button>
          </div>
        </Modal>
      )}
      {asking === "together" && together && (
        <TogetherDialog habit={habit} together={together} onClose={() => setAsking(null)} />
      )}
    </div>
  );
}
