"use client";

import { plural, t } from "@/lib/i18n";
import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Unfold } from "@/components/unfold";
import { PHONE, useMedia } from "@/components/use-media";
import { useToday } from "@/components/today/today-provider";
import { ALL_DAYS, scheduleLabel, WeekdayPicker } from "@/components/today/weekdays";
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
import { takeEmoji } from "@/lib/rules/emoji";
import { PARTS, type Part } from "@/lib/rules/habit-part";
import { withHabit, withHabitPatch } from "@/lib/rules/optimistic";
import { weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import type { TodayHabit } from "@/lib/today/types";
import { LookButton, LookPicker } from "./emoji-picker";
import { Choices, Field } from "./form-parts";
import { HabitGallery } from "./habit-gallery";
import { HabitReminders } from "./habit-reminders";
import { HabitDates } from "./habit-dates";
import { draftOf, GoalFields, readDraft } from "./habit-goal";
import { partLabel } from "./habit-look";
import { LINKS } from "./habit-sleep";
import type { HabitTemplate } from "./habit-templates";
import { PanelHead } from "./panel-head";

/** Курсор сразу в названии, экран на месте. */
const focusQuietly = (input: HTMLInputElement | null) => input?.focus({ preventScroll: true });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Новая привычка: сначала шаблоны и «Своя», потом форма. Из формы можно вернуться к шаблонам на то же место. */
export function NewHabit({ onClose }: { onClose: () => void }) {
  // undefined — ещё выбирают, null — своя с нуля.
  const [template, setTemplate] = useState<HabitTemplate | null>();
  const box = useRef<HTMLDivElement>(null);
  const scrolled = useRef(0);
  const choosing = template === undefined;

  // Листается сама панель: форма начинается сверху, а шаблоны — там, где их оставили.
  useLayoutEffect(() => {
    const panel = box.current?.closest("aside");
    if (panel) panel.scrollTop = choosing ? scrolled.current : 0;
  }, [choosing]);

  function pick(next: HabitTemplate | null) {
    scrolled.current = box.current?.closest("aside")?.scrollTop ?? 0;
    setTemplate(next);
  }

  return (
    <div ref={box}>
      {choosing ? (
        <div className="screen-in flex flex-col gap-3 p-5 max-md:min-h-[calc(88dvh-0.75rem-env(safe-area-inset-bottom))] md:px-6">
          <PanelHead title={t("Новая привычка")} onClose={onClose} />
          <HabitGallery onPick={pick} />
        </div>
      ) : (
        <HabitForm
          template={template ?? undefined}
          onClose={onClose}
          onBack={() => setTemplate(undefined)}
        />
      )}
    </div>
  );
}

/** Настройка в карточке привычки. Название и значок правят над ней, поэтому здесь их нет. */
export function HabitSetup({ habit }: { habit: TodayHabit }) {
  return <HabitForm habit={habit} />;
}

function HabitForm({
  habit,
  template,
  onClose,
  onBack,
}: {
  habit?: TodayHabit;
  /** С чего начать новую. */
  template?: HabitTemplate;
  onClose?: () => void;
  onBack?: () => void;
}) {
  const { state, act, openHabit } = useToday();
  const today = state.dayDate;
  const from = habit ?? template;
  const was = from?.weekdays ?? null;
  const cycle = was && !Array.isArray(was) && "weeks" in was ? was : null;
  const every = was && !Array.isArray(was) && "every" in was ? was : null;

  const [name, setName] = useState(from?.name ?? "");
  const [emoji, setEmoji] = useState(from?.emoji ?? null);
  const [color, setColor] = useState(from?.color ?? null);
  const [part, setPart] = useState<Part | "any">(from?.part ?? "any");
  const [picking, setPicking] = useState(false);
  const look = useRef<HTMLButtonElement>(null);
  const phone = useMedia(PHONE, false);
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
  const [reminds, setReminds] = useState(from?.reminds ?? []);
  const [link, setLink] = useState<(typeof LINKS)[number]["key"]>(from?.link ?? "none");
  const [draft, setDraft] = useState(() => draftOf(from));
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

  /** Всё, что выбрано в строках, или null, если так сохранить нельзя. */
  function read() {
    if (schedule === undefined || !goal) return null;

    const linked = link === "none" ? null : link;
    // Дату не трогали и срока нет — начала не пишем: тогда можно отметить и дни до него.
    const starts = habit?.starts || end || start !== firstDay ? start : null;
    return {
      part: part === "any" ? null : part,
      ...goal,
      weekdays: schedule,
      link: linked,
      reminds: linked ? [] : [...new Set(reminds)].toSorted(),
      starts,
      ends: end,
    };
  }
  const rules = read();
  /** Что поменяли у привычки, которая уже есть. */
  function changes() {
    if (!habit || !rules) return {};
    const old = {
      part: habit.part ?? null,
      goal: habit.goal ?? null,
      unit: habit.unit ?? null,
      step: habit.step ?? 1,
      weekdays: was,
      link: habit.link,
      reminds: habit.reminds ?? [],
      starts: habit.starts ?? null,
      ends: habit.ends ?? null,
    };
    return Object.fromEntries(
      Object.entries(rules).filter(([key, value]) => !same(value, old[key as keyof typeof old])),
    );
  }
  const patch = changes();
  const changed = Object.keys(patch).length > 0;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rules) return;
    if (habit) {
      if (changed) act("PATCH", `/api/habits/${habit.id}`, patch, withHabitPatch(habit.id, patch));
      return;
    }
    if (!title) return;
    const id = crypto.randomUUID();
    const next = { name: title, emoji, color, ...rules };
    act("POST", "/api/habits", { id, ...next }, withHabit(id, next));
    // На компьютере в той же панели остаётся карточка новой привычки, на телефоне лист уходит.
    openHabit(phone ? null : id);
  }

  return (
    <form
      onSubmit={save}
      // Нажатие мимо панели не должно стереть начатое.
      data-dirty={(habit ? changed : Boolean(title)) || undefined}
      className={
        habit
          ? "flex flex-col gap-3"
          : "screen-in flex flex-col gap-3 p-5 max-md:min-h-[calc(88dvh-0.75rem-env(safe-area-inset-bottom))] md:px-6"
      }
    >
      {onClose && (
        <PanelHead title={t("Шаблоны")} onClose={onClose} onBack={onBack}>
          <button
            type="submit"
            disabled={!title || !rules}
            className="btn btn-primary btn-sm mr-2 disabled:opacity-40"
          >
            {t("Добавить")}
          </button>
        </PanelHead>
      )}
      {!habit && (
        <div className="-ml-1 flex items-center gap-1 pb-1">
          <LookButton
            ref={look}
            emoji={emoji}
            color={color}
            open={picking}
            onToggle={() => setPicking(true)}
          />
          {picking && (
            <LookPicker
              anchor={look}
              phone={phone}
              emoji={emoji}
              color={color}
              onEmoji={(next) => {
                setEmoji(next);
                setPicking(false);
              }}
              onColor={setColor}
              onClose={() => setPicking(false)}
            />
          )}
          <input
            aria-label={t("Название")}
            placeholder={t("Название")}
            value={name}
            onChange={(event) => {
              // Смайлик с клавиатуры встаёт на значок, в названии его не остаётся.
              const taken = takeEmoji(event.target.value);
              setName(taken.name);
              if (taken.emoji) setEmoji(taken.emoji);
            }}
            maxLength={60}
            // Панель ещё едет: Safari не должен прокручивать страницу к полю за краем экрана.
            // У шаблона название уже есть: клавиатура только закрыла бы форму.
            ref={template ? undefined : focusQuietly}
            autoComplete="off"
            enterKeyHint="done"
            className="h-11 min-w-0 flex-1 rounded-control bg-transparent px-2 text-xl font-bold outline-none transition-colors placeholder:text-muted/70 hover:bg-foreground/4 focus:bg-foreground/6"
          />
        </div>
      )}

      <div className="group-card">
        <Field
          title={t("Повтор")}
          control={
            <span
              className={`min-w-0 truncate text-sm ${schedule === undefined ? "text-danger" : "text-muted"}`}
            >
              {schedule === undefined ? t("Выбери хотя бы один день") : scheduleLabel(schedule)}
            </span>
          }
        >
          <Choices
            wide
            label={t("Повтор")}
            options={[
              { key: "weeks", label: t("По дням") },
              { key: "every", label: t("Через дни") },
              { key: "times", label: t("За неделю") },
            ]}
            value={kind}
            onChange={setKind}
          />
          {kind === "times" ? (
            <>
              <Stepper value={times} min={1} max={MAX_TIMES} onChange={setTimes}>
                {t("{0} в неделю", plural(times, "раз|раза|раз"))}
              </Stepper>
              <p className="text-sm text-muted">{t("Дни любые, стрик считается неделями")}</p>
            </>
          ) : kind === "weeks" ? (
            <>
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
                  className="-my-0.5 -ml-2 flex items-center gap-1.5 self-start rounded-lg px-2 py-1 text-sm font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:min-h-11"
                >
                  <Icon path={ICONS.plus} />
                  {weeks.length === 1 ? t("Чередовать недели") : t("Ещё неделя")}
                </button>
              )}
            </>
          ) : (
            <>
              <Stepper value={step} min={2} max={MAX_EVERY} onChange={setStep}>
                {step === 2 ? t("Через день") : t("Раз в {0}", plural(step, "день|дня|дней"))}
              </Stepper>
              {going && (
                <Choices
                  label={t("Начать")}
                  options={[
                    { key: "today", label: t("С сегодня") },
                    { key: "tomorrow", label: t("С завтра") },
                  ]}
                  value={fromToday ? "today" : "tomorrow"}
                  onChange={(key) => setFromToday(key === "today")}
                />
              )}
            </>
          )}
        </Field>
        <Field
          title={t("Время дня")}
          control={
            <Choices
              wide={phone}
              label={t("Время дня")}
              options={(["any", ...PARTS] as const).map((key) => ({
                key,
                label: key === "any" ? t("Любое") : partLabel(key),
              }))}
              value={part}
              onChange={setPart}
            />
          }
        />
      </div>
      <div className="group-card">
        {link === "none" && (
          <>
            <HabitReminders value={reminds} onChange={setReminds} />
            <GoalFields value={draft} onChange={setDraft} />
          </>
        )}
        {links.length > 1 && (
          <Field
            title={t("Как отмечать")}
            control={
              <Choices
                label={t("Как отмечать")}
                options={links.map(({ key, label }) => ({ key, label: label() }))}
                value={link}
                onChange={setLink}
              />
            }
          >
            {link !== "none" && (
              <p className="text-sm text-muted">{LINKS.find(({ key }) => key === link)?.note()}</p>
            )}
          </Field>
        )}
      </div>
      <HabitDates
        start={start}
        end={end}
        today={today}
        onChange={(nextStart, nextEnd) => {
          setStart(nextStart);
          setEnd(nextEnd);
        }}
      />

      {/* Поменяли — кнопка выходит снизу и остаётся под рукой. Не меняли — её нет. */}
      {habit && (
        // Фон тянется и под кнопку: у листа телефона снизу ещё отступ, форма в нём просвечивала.
        <div className="sticky bottom-0 z-10 -mt-3 bg-pane after:absolute after:inset-x-0 after:top-full after:h-16 after:bg-inherit">
          <Unfold show={changed || !rules}>
            <div className="pt-3 pb-5">
              <button
                type="submit"
                disabled={!rules}
                className="btn btn-primary w-full py-3 disabled:opacity-40"
              >
                {t("Сохранить")}
              </button>
            </div>
          </Unfold>
        </div>
      )}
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
