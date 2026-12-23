"use client";

import { plural, t } from "@/lib/i18n";
import { useState, type FormEvent, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { ColorPicker } from "@/components/color-picker";
import { Modal } from "@/components/modal";
import { Segments } from "@/components/segments";
import { Unfold } from "@/components/unfold";
import { useToday } from "@/components/today/today-provider";
import { ALL_DAYS, WeekdayPicker } from "@/components/today/weekdays";
import {
  cycleWeek,
  isHabitDay,
  MAX_EVERY,
  MAX_TIMES,
  MAX_WEEKS,
  readSchedule,
  timesOf,
  type Schedule,
} from "@/lib/rules/habit-days";
import { PARTS, type Part } from "@/lib/rules/habit-part";
import { withHabit, withHabitPatch } from "@/lib/rules/optimistic";
import { weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import type { TodayHabit } from "@/lib/today/types";
import { EmojiButton, EmojiPanel } from "./emoji-picker";
import { HabitDates } from "./habit-dates";
import { draftOf, GoalFields, readDraft } from "./habit-goal";
import { partLabel } from "./habit-look";
import { LINKS } from "./habit-sleep";

const REMIND_AT = "20:00";
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Новая привычка или правка: смайлик, название, цвет, цель, время дня, расписание, начало и срок, напоминание и как отмечать. */
export function HabitDialog({ habit, onClose }: { habit?: TodayHabit; onClose: () => void }) {
  return (
    <Modal title={habit ? t("Привычка") : t("Новая привычка")} onClose={onClose}>
      <HabitForm habit={habit} onClose={onClose} />
    </Modal>
  );
}

export function HabitForm({ habit, onClose }: { habit?: TodayHabit; onClose: () => void }) {
  const { state, act, openHabit } = useToday();
  const today = state.dayDate;
  const was = habit?.weekdays ?? null;
  const cycle = was && !Array.isArray(was) && "weeks" in was ? was : null;
  const every = was && !Array.isArray(was) && "every" in was ? was : null;

  const [name, setName] = useState(habit?.name ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? null);
  const [color, setColor] = useState(habit?.color ?? null);
  const [part, setPart] = useState<Part | "any">(habit?.part ?? "any");
  const [picking, setPicking] = useState(false);
  const [kind, setKind] = useState<"weeks" | "every" | "times">(
    every ? "every" : timesOf(was) ? "times" : "weeks",
  );
  const [times, setTimes] = useState(timesOf(was) ?? 3);
  const [weeks, setWeeks] = useState<number[][]>(
    cycle ? cycle.weeks : [Array.isArray(was) ? was : ALL_DAYS],
  );
  const [step, setStep] = useState(every?.every ?? 2);
  // Следующий нужный день: сегодня или завтра. Для «через день» этого хватает.
  const [fromToday, setFromToday] = useState(every ? isHabitDay(every, today) : true);
  // Первый и последний день. Без выбора начало — день, когда привычку завели.
  const firstDay = habit?.starts ?? habit?.since ?? today;
  const [start, setStart] = useState(firstDay);
  const [end, setEnd] = useState(habit?.ends ?? null);
  // Уже идущей «раз в N дней» ближайший день выбирают кнопками, остальным хватает даты начала.
  const going = Boolean(habit) && start <= today;
  const [remind, setRemind] = useState(habit?.remind ?? null);
  const [link, setLink] = useState<(typeof LINKS)[number]["key"]>(habit?.link ?? "none");
  const [draft, setDraft] = useState(() => draftOf(habit));
  // Со сном привычка отмечается сама, числа у неё нет.
  const goal = readDraft(link === "none" ? draft : { ...draft, on: false });
  // Привычка «Режим сна» бывает одна: если она есть, второй такой не предлагаем.
  const links = LINKS.filter(
    ({ key }) =>
      key === "none" || !state.habits.some((item) => item.link === key && item.id !== habit?.id),
  );

  // Круг недель считается от понедельника той недели, с которой его завели.
  const cycleStart = cycle?.start ?? weekStart(today);
  const now = weeks.length > 1 ? cycleWeek({ weeks, start: cycleStart }, today) : 0;
  const everyStart = !going
    ? start
    : every && every.every === step && fromToday === isHabitDay(every, today)
      ? every.start
      : addDays(today, fromToday ? 0 : 1);
  const schedule: Schedule | undefined = readSchedule(
    kind === "times"
      ? { times }
      : kind === "every"
        ? { every: step, start: everyStart }
        : { weeks, start: cycleStart },
  );
  const title = name.trim();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title || schedule === undefined || !goal) return;
    const linked = link === "none" ? null : link;
    // Дату не трогали и срока нет — начала не пишем: тогда можно отметить и дни до него.
    const starts = habit?.starts || end || start !== firstDay ? start : null;
    const next = {
      name: title,
      emoji,
      color,
      part: part === "any" ? null : part,
      ...goal,
      weekdays: schedule,
      link: linked,
      remind: linked ? null : remind,
      starts,
      ends: end,
    };
    if (habit) {
      const old = {
        name: habit.name,
        emoji: habit.emoji ?? null,
        color: habit.color ?? null,
        part: habit.part ?? null,
        goal: habit.goal ?? null,
        unit: habit.unit ?? null,
        step: habit.step ?? 1,
        weekdays: was,
        link: habit.link,
        remind: habit.remind ?? null,
        starts: habit.starts ?? null,
        ends: habit.ends ?? null,
      };
      const patch = Object.fromEntries(
        Object.entries(next).filter(([key, value]) => !same(value, old[key as keyof typeof old])),
      );
      if (Object.keys(patch).length > 0) {
        act("PATCH", `/api/habits/${habit.id}`, patch, withHabitPatch(habit.id, patch));
      }
    } else {
      const id = crypto.randomUUID();
      act("POST", "/api/habits", { id, ...next }, withHabit(id, next));
      openHabit(id);
    }
    onClose();
  }

  return (
    <form onSubmit={save} className="mt-4 flex flex-col gap-6">
      <div>
        <div className="flex items-center gap-2">
          <EmojiButton value={emoji} open={picking} onToggle={() => setPicking(!picking)} />
          <input
            aria-label={t("Название")}
            placeholder={t("Например, зарядка")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoFocus={!habit}
            autoComplete="off"
            enterKeyHint="done"
            className="field min-w-0 flex-1"
          />
        </div>
        <Unfold show={picking}>
          <EmojiPanel
            value={emoji}
            onPick={(next) => {
              setEmoji(next);
              setPicking(false);
            }}
          />
        </Unfold>
        <div className="mt-3">
          <ColorPicker value={color} onChange={setColor} />
        </div>
      </div>

      {link === "none" && <GoalFields value={draft} onChange={setDraft} />}

      <section aria-label={t("Расписание")} className="flex flex-col gap-3">
        <Segments
          label={t("Расписание")}
          options={[
            { key: "weeks", label: t("По дням") },
            { key: "every", label: t("Через дни") },
            { key: "times", label: t("За неделю") },
          ]}
          value={kind}
          onChange={setKind}
          className="[&_button]:px-2"
        />
        {kind === "times" ? (
          <div className="flex flex-col gap-3">
            <Stepper value={times} min={1} max={MAX_TIMES} onChange={setTimes}>
              {t("{0} в неделю", plural(times, "раз|раза|раз"))}
            </Stepper>
            <p className="text-sm text-muted">{t("Дни любые, стрик считается неделями")}</p>
          </div>
        ) : kind === "weeks" ? (
          <div className="flex flex-col gap-3">
            {weeks.map((days, index) => (
              <div key={index} className="flex flex-col gap-1">
                {weeks.length > 1 && (
                  <div className="flex h-7 items-center gap-2 text-sm">
                    <span className="font-semibold">{t("Неделя {0}", index + 1)}</span>
                    {index === now && <span className="text-muted">{t("идёт сейчас")}</span>}
                    <button
                      type="button"
                      aria-label={t("Убрать неделю {0}", index + 1)}
                      title={t("Убрать")}
                      onClick={() => setWeeks(weeks.toSpliced(index, 1))}
                      className="icon-btn -my-2 -mr-2 ml-auto"
                    >
                      <Icon path={ICONS.cross} className="size-3.5" />
                    </button>
                  </div>
                )}
                <WeekdayPicker
                  label={t("Неделя {0}", index + 1)}
                  value={days}
                  onChange={(next) => setWeeks(weeks.with(index, next))}
                />
              </div>
            ))}
            {weeks.length < MAX_WEEKS && (
              <button
                type="button"
                onClick={() =>
                  // Вторая неделя начинается с остальных дней: пн, ср, пт — потом вт, чт, сб, вс.
                  setWeeks([
                    ...weeks,
                    weeks.length === 1 && weeks[0].length < 7
                      ? ALL_DAYS.filter((day) => !weeks[0].includes(day))
                      : weeks.at(-1)!,
                  ])
                }
                className="-ml-2 flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-sm font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:min-h-11"
              >
                <Icon path={ICONS.plus} />
                {weeks.length === 1 ? t("Чередовать недели") : t("Ещё неделя")}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Stepper value={step} min={2} max={MAX_EVERY} onChange={setStep}>
              {step === 2 ? t("Через день") : t("Раз в {0}", plural(step, "день|дня|дней"))}
            </Stepper>
            {going && (
              <Segments
                label={t("Начать")}
                options={[
                  { key: "today", label: t("С сегодня") },
                  { key: "tomorrow", label: t("С завтра") },
                ]}
                value={fromToday ? "today" : "tomorrow"}
                onChange={(key) => setFromToday(key === "today")}
                className="self-start"
              />
            )}
          </div>
        )}
        {schedule === undefined && (
          <p className="text-sm text-danger">{t("Выбери хотя бы один день")}</p>
        )}
      </section>

      <Segments
        label={t("Время дня")}
        options={(["any", ...PARTS] as const).map((key) => ({
          key,
          label: partLabel(key === "any" ? null : key),
        }))}
        value={part}
        onChange={setPart}
        className="[&_button]:px-2"
      />

      <HabitDates
        start={start}
        end={end}
        today={today}
        onChange={(nextStart, nextEnd) => {
          setStart(nextStart);
          setEnd(nextEnd);
        }}
      />

      {links.length > 1 && (
        <section aria-label={t("Как отмечать")} className="flex flex-col gap-2">
          <Segments
            label={t("Как отмечать")}
            options={links.map(({ key, label }) => ({ key, label: label() }))}
            value={link}
            onChange={setLink}
            className="self-start"
          />
          <p className="text-sm text-muted">{LINKS.find(({ key }) => key === link)?.note()}</p>
        </section>
      )}

      {link === "none" && (
        <div className="flex min-h-11 items-center gap-2">
          <Icon path={ICONS.bell} className="size-4.5 text-muted" />
          <span className="flex-1 font-semibold">{t("Напомнить")}</span>
          {remind ? (
            <>
              <input
                type="time"
                aria-label={t("Напомнить")}
                value={remind}
                onChange={(event) => event.target.value && setRemind(event.target.value)}
                className="field w-auto tabular-nums"
              />
              <button
                type="button"
                aria-label={t("Не напоминать")}
                title={t("Не напоминать")}
                onClick={() => setRemind(null)}
                className="icon-btn -mr-2"
              >
                <Icon path={ICONS.cross} className="size-3.5" />
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setRemind(REMIND_AT)} className="btn btn-sm">
              {t("Выбрать время")}
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="btn flex-1 py-3">
          {t("Отмена")}
        </button>
        <button
          type="submit"
          disabled={!title || schedule === undefined || !goal}
          className="btn btn-primary flex-1 py-3 disabled:opacity-40"
        >
          {habit ? t("Сохранить") : t("Добавить")}
        </button>
      </div>
    </form>
  );
}

function Stepper({
  value,
  min,
  max,
  onChange,
  children,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  children: ReactNode;
}) {
  const button = (to: number, label: string, path: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={to < min || to > max}
      onClick={() => onChange(to)}
      className="icon-btn bg-foreground/6 disabled:opacity-40"
    >
      <Icon path={path} />
    </button>
  );
  return (
    <div className="flex items-center gap-2">
      {button(value - 1, t("Меньше"), "M3 8h10")}
      <span aria-live="polite" className="min-w-28 text-center font-semibold tabular-nums">
        {children}
      </span>
      {button(value + 1, t("Больше"), ICONS.plus)}
    </div>
  );
}
