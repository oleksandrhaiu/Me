"use client";

import { useRef, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { LookButton, LookPicker } from "@/components/habits/emoji-picker";
import { HabitSetup } from "@/components/habits/habit-form";
import { PanelHead } from "@/components/habits/panel-head";
import { Segments } from "@/components/segments";
import { PHONE, useMedia } from "@/components/use-media";
import { useHabitSkip } from "@/components/habits/use-habit-skip";
import { useHabitArchive } from "@/components/habits/use-habit-archive";
import { AmountControl } from "@/components/habits/habit-goal";
import { habitTint, partLabel } from "@/components/habits/habit-look";
import { HabitNotes } from "@/components/habits/habit-notes";
import { HabitMonth } from "@/components/habits/habit-month";
import { checkLocked, linkedTitle, SleepParts } from "@/components/habits/habit-sleep";
import { Overview } from "@/components/overview";
import { patchRemote, reload, reloadAll, useRemote } from "@/components/people/remote";
import { CAPS } from "@/components/chart";
import { t } from "@/lib/i18n";
import type { Together } from "@/lib/people/types";
import { isDue, timesOf } from "@/lib/rules/habit-days";
import { isAwaited, isSkipped } from "@/lib/rules/habit-week";
import { amountOf, tapBody } from "@/lib/rules/habit-goal";
import { habitStats } from "@/lib/rules/habit-stats";
import { takeEmoji } from "@/lib/rules/emoji";
import { withHabitPatch, withoutHabit } from "@/lib/rules/optimistic";
import type { HabitDetails } from "@/lib/today/habits";
import type { TodayHabit } from "@/lib/today/types";
import { HabitDeleteDialog } from "./habit-delete";
import { HabitCheck } from "./habit-check";
import { PartnerFaces, TogetherDialog } from "./habit-together";
import { useToday } from "./today-provider";
import {
  formatRun,
  periodLabel,
  planLabel,
  remindsLabel,
  scheduleLabel,
  weekdayNames,
} from "./weekdays";

/** Карточка привычки: сверху отметка, значок и название, ниже одно из двух — прогресс или настройка. */
export function HabitDetail({
  habit,
  together,
  day,
  onClose,
  onBack,
}: {
  habit: TodayHabit;
  /** День, выбранный на экране привычек: заметка сначала к нему. */
  day?: string;
  together?: Together;
  onClose: () => void;
  /** Открыта из «Настройки привычек»: туда и возвращает. */
  onBack?: () => void;
}) {
  const { state, act, send, showToast, habitTab, openHabit } = useToday();
  const path = `/api/habits/${habit.id}`;
  const { data } = useRemote<HabitDetails>(path);
  const { archive } = useHabitArchive();
  const skip = useHabitSkip();
  const [asking, setAsking] = useState<"reset" | "together" | "delete" | null>(null);
  const [picking, setPicking] = useState(false);
  const look = useRef<HTMLButtonElement>(null);
  const phone = useMedia(PHONE, false);
  const [noteDay, setNoteDay] = useState<string | null>(null);
  const [name, setName] = useState(habit.name);

  // Сегодняшняя отметка уже в состоянии дня, раньше ответа сервера.
  const days = data
    ? habit.done
      ? [...new Set([...data.days, state.dayDate])]
      : data.days.filter((day) => day !== state.dayDate)
    : [];
  // Пока данные едут — те же графики, только пустые: экран не прыгает.
  const stats = habitStats(
    days,
    state.dayDate,
    data?.since ?? state.dayDate,
    habit.weekdays,
    habit,
    habit.skips,
  );
  const loading = !data;
  // Нет ни одной отметки — одна строка вместо нулей и пустых графиков.
  const empty = !loading && stats.total === 0;

  async function check(body: ReturnType<typeof tapBody> = tapBody(habit)) {
    await send("POST", `${path}/check`, body);
    await reload(path);
  }

  function rename() {
    const next = name.trim();
    if (!next || next === habit.name) return setName(habit.name);
    // Смайлик из названия встаёт на место смайлика привычки.
    const { name: rest, emoji } = takeEmoji(next);
    const clean = rest.trim();
    const patch = emoji && clean ? { name: clean, emoji } : { name: next };
    setName(patch.name);
    act("PATCH", path, patch, withHabitPatch(habit.id, patch));
  }

  const paint = (patch: Pick<TodayHabit, "emoji"> | Pick<TodayHabit, "color">) =>
    act("PATCH", path, patch, withHabitPatch(habit.id, patch));

  /** Любой прошедший день: видно сразу, стрик пересчитает сервер. */
  async function mark(day: string) {
    if (day === state.dayDate) return check();
    const done = !days.includes(day);
    patchRemote<HabitDetails>(path, (old) => ({
      ...old,
      days: done ? [...old.days, day].toSorted() : old.days.filter((item) => item !== day),
    }));
    const error = await send("POST", `${path}/days`, { day, done });
    if (error) showToast({ id: "habit", title: error, tone: "error" });
    await Promise.all([reload(path), reloadAll("/api/habits/marks")]);
  }

  /** Возвращает, сохранилась ли заметка. */
  async function saveNote(at: string, note: string): Promise<boolean> {
    const error = await send("POST", `${path}/note`, { day: at, note });
    if (error) showToast({ id: "habit", title: error, tone: "error" });
    else await reload(path);
    return !error;
  }

  function remove() {
    setAsking(null);
    act("DELETE", path, undefined, withoutHabit(habit.id));
    (onBack ?? onClose)();
  }

  async function reset() {
    setAsking(null);
    await send("PATCH", path, { reset: true }, (current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === habit.id
          ? { ...item, done: false, streak: 0, best: 0, amount: 0, skips: [] }
          : item,
      ),
    }));
    await reload(path);
  }

  const most = Math.max(1, ...(stats?.weekdays ?? []));
  const period = periodLabel(habit, state.dayDate);
  const partners = together?.partners[habit.id];

  return (
    <div
      style={habitTint(habit.color)}
      className="screen-in flex min-h-full flex-col gap-6 p-5 max-md:min-h-[calc(88dvh-0.75rem-env(safe-area-inset-bottom))] md:px-8"
    >
      <PanelHead
        title={onBack ? t("Настройка привычек") : t("Привычка")}
        onClose={onClose}
        onBack={onBack}
      />

      <div className="-ml-2 flex items-center gap-1">
        <button
          type="button"
          aria-pressed={habit.done}
          aria-label={habit.done ? t("Снять отметку") : t("Отметить сегодня")}
          title={linkedTitle(habit, state.dayDate)}
          disabled={checkLocked(habit)}
          onClick={() => void check()}
          className="grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-35"
        >
          <HabitCheck
            done={habit.done}
            progress={habit.goal ? { amount: amountOf(habit), goal: habit.goal } : undefined}
          />
        </button>
        <LookButton
          ref={look}
          emoji={habit.emoji ?? null}
          color={habit.color ?? null}
          open={picking}
          onToggle={() => setPicking(true)}
        />
        {picking && (
          <LookPicker
            anchor={look}
            phone={phone}
            emoji={habit.emoji ?? null}
            color={habit.color ?? null}
            onEmoji={(emoji) => {
              paint({ emoji });
              setPicking(false);
            }}
            onColor={(color) => paint({ color })}
            onClose={() => setPicking(false)}
          />
        )}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={rename}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          aria-label={t("Название привычки")}
          maxLength={60}
          className="min-w-0 flex-1 rounded-control bg-transparent px-2 py-1 text-2xl font-bold outline-none focus:bg-foreground/6"
        />
      </div>

      <Segments
        label={t("Привычка")}
        options={[
          { key: "progress", label: t("Прогресс") },
          { key: "setup", label: t("Настройка") },
        ]}
        value={habitTab}
        onChange={(tab) => openHabit(habit.id, tab)}
      />

      {habitTab === "setup" ? (
        <>
          <HabitSetup habit={habit} />
          <div className="relative z-10 mt-auto flex flex-wrap gap-2 border-t border-foreground/6 pt-4">
            <button type="button" onClick={() => setAsking("reset")} className="btn btn-sm">
              {t("Начать заново")}
            </button>
            <button
              type="button"
              onClick={() => {
                archive(habit);
                onClose();
              }}
              className="btn btn-sm"
            >
              <Icon path={ICONS.archive} className="size-4.5" />
              {t("В архив")}
            </button>
            <button
              type="button"
              onClick={() => setAsking("delete")}
              className="btn btn-sm text-danger"
            >
              {t("Удалить")}
            </button>
          </div>
        </>
      ) : (
        <>
          {habit.goal && (
            <AmountControl
              habit={habit}
              disabled={checkLocked(habit)}
              onSet={(amount) => void check({ amount })}
            />
          )}

          <div className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span>{scheduleLabel(habit.weekdays)}</span>
              {habit.part && <span>{partLabel(habit.part)}</span>}
              {(timesOf(habit.weekdays) !== null || skip.skipped(habit)) && (
                <span className="tabular-nums">{planLabel(habit, state.dayDate)}</span>
              )}
              {period && <span className="tabular-nums">{period}</span>}
              {remindsLabel(habit) && (
                <span className="flex items-center gap-1 tabular-nums">
                  <Icon path={ICONS.bell} className="size-3.5" />
                  {remindsLabel(habit)}
                </span>
              )}
              {habit.link && <SleepParts link={habit.link} className="text-sm" />}
            </div>
            {together && (
              <button
                type="button"
                onClick={() => setAsking("together")}
                className="btn btn-sm shrink-0"
              >
                {partners ? (
                  <PartnerFaces partners={partners} />
                ) : (
                  <>
                    <Icon path={ICONS.people} className="size-4.5" />
                    {t("Делать с другом")}
                  </>
                )}
              </button>
            )}
          </div>

          <div className={`flex flex-col gap-7 transition-opacity ${loading ? "opacity-50" : ""}`}>
            {empty && (
              <p className="text-sm text-muted">
                {t("Отметь первый день, и здесь появится статистика")}
              </p>
            )}
            {!empty && (
              <Overview
                bare
                items={[
                  [t("Сила за 30 дней"), `${Math.round(stats.strength * 100)}%`],
                  [t("Подряд"), formatRun(habit, habit.streak)],
                  [t("Рекорд"), formatRun(habit, Math.max(habit.best, stats.bestRun))],
                  [t("Всего раз"), stats.total],
                ]}
              />
            )}

            <HabitMonth
              days={days}
              isNeeded={(day) => isDue(habit, day)}
              isAwaited={(day) => isAwaited(habit, day)}
              isSkipped={(day) => isSkipped(habit, day)}
              notes={data?.notes}
              since={data?.since ?? state.dayDate}
              today={state.dayDate}
              locked={loading}
              onToggle={(day) => void mark(day)}
            />

            {data && (
              <HabitNotes
                notes={data.notes}
                day={noteDay ?? day ?? state.dayDate}
                today={state.dayDate}
                onDay={setNoteDay}
                onSave={saveNote}
              />
            )}

            {!empty && (
              <>
                <section aria-label={t("По дням недели")} className="flex flex-col gap-3">
                  <h2 className="section-title">{t("По дням недели")}</h2>
                  <div className="flex h-28 items-end gap-2">
                    {stats.weekdays.map((count, index) => (
                      <div
                        key={index}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                      >
                        <span className="text-xs text-muted tabular-nums">{count || ""}</span>
                        <span
                          className={`w-full max-w-7 rounded-full ${count ? CAPS.primary : "bg-foreground/6"}`}
                          style={{ height: `${Math.max(6, (count / most) * 100)}%` }}
                        />
                        <span className="text-xs text-muted">{weekdayNames()[index]}</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section aria-label={t("По неделям")} className="flex flex-col gap-3">
                  <h2 className="section-title">{t("По неделям")}</h2>
                  <div className="flex h-24 items-end gap-1">
                    {stats.weeks.slice(-12).map((week) => {
                      const count = week.filter(({ done }) => done).length;
                      return (
                        <span
                          key={week[0].day}
                          title={`${week[0].day}: ${count}/7`}
                          className={`flex-1 rounded-t-md rounded-b-sm ${count ? CAPS.primary : "bg-foreground/6"}`}
                          style={{ height: `${Math.max(6, (count / 7) * 100)}%` }}
                        />
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </div>

          {skip.offered(habit) && (
            <div className="mt-auto border-t border-foreground/6 pt-4">
              <button
                type="button"
                disabled={!skip.skipped(habit) && skip.left(habit) <= 0}
                title={t(
                  "Стрик подождёт. В этом месяце осталось: {0}",
                  Math.max(0, skip.left(habit)),
                )}
                onClick={() => skip.toggle(habit)}
                className="btn btn-sm"
              >
                {skip.skipped(habit) ? t("Не пропускать") : t("Пропустить сегодня")}
              </button>
            </div>
          )}
        </>
      )}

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
        <HabitDeleteDialog name={habit.name} onClose={() => setAsking(null)} onDelete={remove} />
      )}
      {asking === "together" && together && (
        <TogetherDialog habit={habit} together={together} onClose={() => setAsking(null)} />
      )}
    </div>
  );
}
