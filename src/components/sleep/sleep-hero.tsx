"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";
import { minutesBetween, shiftTime } from "@/lib/rules/schedule";
import type { SleepKind } from "@/lib/rules/sleep";
import { SleepIcon, useNextMark } from "./sleep-now";
import { Icon, ICONS } from "@/components/icon";

/** Звёзды: место в процентах и размер в пикселях. */
const STARS = [
  [8, 22, 2],
  [17, 62, 1],
  [24, 14, 1],
  [28, 44, 2],
  [36, 5, 1],
  [96, 36, 1],
  [66, 6, 2],
  [68, 52, 1],
  [76, 24, 1],
  [84, 44, 2],
  [91, 16, 1],
  [95, 66, 1],
];
/** Кофеин держится долго: последняя чашка за восемь часов до сна. */
const COFFEE_BEFORE = 8 * 60;
const SCREENS_BEFORE = 60;
const ACTIONS: { kind: SleepKind; label: string }[] = [
  {
    kind: "bed",
    get label() {
      return t("Ложусь спать");
    },
  },
  {
    kind: "wake",
    get label() {
      return t("Встаю");
    },
  },
];

/**
 * Ночное небо во всю ширину. Свечение гаснет к краям со всех сторон, иначе видна
 * граница слоя.
 */
export function SleepSky() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-160 bg-[radial-gradient(closest-side,rgb(94_92_230/0.3),transparent)]"
    >
      {STARS.map(([left, top, size]) => (
        <span
          key={left}
          style={{ left: `${left}%`, top: `${top}%`, width: size * 1.5, height: size * 1.5 }}
          className="absolute rounded-full bg-white/60"
        />
      ))}
    </div>
  );
}

/**
 * Верх экрана сна: ближайшее время и одна кнопка — та отметка, которую сейчас можно сделать. С
 * опозданием отметить тоже можно, но кнопка уже не главная и сразу говорит, что ночь не засчитается.
 */
export function SleepHero({
  bed,
  manual,
  children,
}: {
  bed: string;
  /** Последняя ночь записана вручную: подъём у неё не поправляют. */
  manual: boolean;
  children: ReactNode;
}) {
  const { state } = useToday();
  const { isBed, isOpen, target, title, hint, missed, mark, pending, error } = useNextMark();
  const time = (iso: string) => formatTime(iso, state.timeZone);
  const marks = ACTIONS.map((action) => ({ ...action, ...state.sleepMarks[action.kind] }));
  const open = marks.filter((item) => item.state === "open");
  const late = marks.filter((item) => item.state === "late");
  const done = marks.filter((item) => item.state === "done" && item.at);

  return (
    <section
      aria-label={t("Сон сейчас")}
      className="relative flex flex-col items-center gap-6 pt-2 pb-6 text-center md:pt-6"
    >
      <div>
        <p className="flex items-center justify-center gap-2 text-lg font-bold">
          <SleepIcon
            isBed={isBed}
            className={`size-5 ${isBed ? "text-primary" : "text-amber"}`}
          />
          {title ?? (isBed ? t("Отбой") : t("Подъём"))}
        </p>
        <p className="mt-1 text-7xl leading-none font-extrabold tracking-tight tabular-nums md:text-8xl">
          {target}
        </p>
        <p className="mt-3 text-muted">{hint}</p>
        {done.map(({ kind, at }) => (
          <p key={kind} className="mt-1 flex items-center justify-center gap-1.5 text-sm text-muted">
            <Icon path={ICONS.check} className="size-3.5 text-success" />
            {kind === "bed" ? t("Отбой отмечен в {0}", time(at!)) : t("Подъём отмечен в {0}", time(at!))}
          </p>
        ))}
        {missed && <p className="mt-1 text-sm text-glow">{missed}</p>}
      </div>

      {open.map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          disabled={pending}
          onClick={() => mark(kind)}
          className="btn btn-primary btn-lg snow-cap"
        >
          {label}
        </button>
      ))}
      {late.map(({ kind, label }) => (
        <div key={kind} className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => mark(kind)}
            className={`btn ${open.length === 0 ? "btn-lg" : "min-h-11"}`}
          >
            {label}
          </button>
          <p className="text-sm text-muted">{t("Время запишем, но ночь не засчитается")}</p>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {state.sleep.wakeAt && !manual && !(isOpen && isBed) && <EarlierWake wakeAt={state.sleep.wakeAt} />}
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        {children}
        {state.sleepMarks.bed.state !== "done" && !isOpen && <Evening bed={bed} />}
      </div>
    </section>
  );
}

/** Что успеть до отбоя: последний кофе и экраны. Прошедшее гаснет. */
function Evening({ bed }: { bed: string }) {
  const { state } = useToday();
  const now = useServerNow();
  const clock = (value: string) => formatTime(value, state.timeZone);
  // День начинается не в полночь: так отбой в 00:30 стоит после кофе.
  const start = clock(state.closesAt);
  const passed = minutesBetween(start, clock(new Date(now).toISOString()));
  const steps = [
    { time: shiftTime(bed, -COFFEE_BEFORE), icon: ICONS.coffee, text: t("Последний кофе") },
    { time: shiftTime(bed, -SCREENS_BEFORE), icon: ICONS.noScreen, text: t("Без экранов") },
  ];

  return (
    <ul aria-label={t("Сегодня вечером")} className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {steps.map(({ time, icon, text }) => (
        <li
          key={text}
          className={`flex items-center gap-2 text-sm text-muted ${
            minutesBetween(start, time) < passed ? "opacity-45" : ""
          }`}
        >
          <Icon path={icon} className="size-4.5" />
          {text}
          <span className="font-bold text-foreground tabular-nums">{time}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Встал раньше, чем отметился: тихая строка под кнопками. Время подъёма меняется на своё, и
 * ночь засчитывается по нему, если оно в окне и отбой был вовремя.
 */
function EarlierWake({ wakeAt }: { wakeAt: string }) {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!time) return;
    if (await run("PATCH", "/api/sleep/wake", { time })) {
      setOpen(false);
      router.refresh();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("Встал раньше, чем отметился?")}
      </button>
    );
  }
  return (
    <form onSubmit={save} className="relative flex flex-col items-center gap-2">
      <p className="text-sm text-muted">
        {t("Отмечено в {0}. Во сколько встал на самом деле?", formatTime(wakeAt, state.timeZone))}
      </p>
      <div className="flex items-center gap-2">
        <input
          type="time"
          aria-label={t("Во сколько встал")}
          value={time}
          onChange={(event) => setTime(event.target.value)}
          autoFocus
          required
          className="field w-32 text-center text-base"
        />
        <button type="submit" disabled={pending || !time} className="btn btn-primary">
          {t("Сохранить")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn">
          {t("Отмена")}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
