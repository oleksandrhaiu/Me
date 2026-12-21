"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";
import { minutesBetween, shiftTime } from "@/lib/rules/schedule";
import type { SleepKind } from "@/lib/rules/sleep";
import type { SleepMarkState } from "@/lib/today/types";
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

/** Верх экрана сна: что дальше, две отметки и план на вечер. Всё главное видно без прокрутки. */
export function SleepHero({ bed, children }: { bed: string; children: ReactNode }) {
  const { state } = useToday();
  const { isBed, isOpen, target, title, left, missed, mark, pending, error } = useNextMark();

  const note = ({ state: mark, at, opensAt, closesAt }: SleepMarkState) => {
    const time = (iso: string) => formatTime(iso, state.timeZone);
    if (mark === "done") return t("отмечено в {0}", time(at!));
    if (mark === "open") return t("вовремя до {0}", time(closesAt));
    if (mark === "late") return t("запишем, но ночь не засчитается");
    return t("с {0}", time(opensAt));
  };

  return (
    <section
      aria-label={t("Сон сейчас")}
      className="relative flex flex-col items-center gap-8 pt-4 pb-8 text-center md:pt-8"
    >
      <div className="relative">
        <p className="text-5xl leading-tight font-extrabold tracking-tight tabular-nums md:text-6xl">
          {target}
        </p>
        <p className="mt-1 text-lg font-bold">{title ?? (isBed ? t("Отбой") : t("Подъём"))}</p>
        <p className="mt-1 text-muted">{isOpen ? t("Отметь внизу") : t("через {0}", left)}</p>
        {missed && <p className="mt-2 text-sm text-glow">{missed}</p>}
        <div className="mt-5 flex justify-center">{children}</div>
      </div>
      <div className="relative grid w-full max-w-lg grid-cols-2 gap-3">
        {ACTIONS.map(({ kind, label }) => {
          const item = state.sleepMarks[kind];
          const active = item.state === "open" || item.state === "late";
          const main = isOpen && isBed === (kind === "bed") && item.state === "open";
          return (
            <button
              key={kind}
              type="button"
              disabled={!active || pending}
              onClick={() => mark(kind)}
              className={`flex flex-col items-center gap-1.5 rounded-card px-3 py-5 transition enabled:active:scale-97 ${
                main
                  ? "bg-primary text-background shadow-lg shadow-primary/25 hover:brightness-110"
                  : active
                    ? "bg-white/10 hover:bg-white/14"
                    : "bg-white/5"
              }`}
            >
              <SleepIcon
                isBed={kind === "bed"}
                className={`size-7 ${main ? "" : kind === "bed" ? "text-primary" : "text-amber"} ${active ? "" : "opacity-60"}`}
              />
              <span
                className={`text-lg leading-tight font-bold ${active ? "" : "text-foreground/70"}`}
              >
                {label}
              </span>
              <span
                className={`text-sm leading-snug ${main ? "text-background/75" : "text-muted"}`}
              >
                {note(item)}
              </span>
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="relative text-sm text-danger">
          {error}
        </p>
      )}
      {state.sleep.wakeAt && <EarlierWake wakeAt={state.sleep.wakeAt} />}
      {state.sleepMarks.bed.state !== "done" && <Tonight bed={bed} />}
    </section>
  );
}

/** Вечер по шагам: прошедшее гаснет, ближайшее выделено. */
function Tonight({ bed }: { bed: string }) {
  const { state } = useToday();
  const now = useServerNow();
  const clock = (value: string) => formatTime(value, state.timeZone);
  // День начинается не в полночь: так отбой в 00:30 стоит после кофе.
  const start = clock(state.closesAt);
  const passed = minutesBetween(start, clock(new Date(now).toISOString()));
  const steps = [
    { time: shiftTime(bed, -COFFEE_BEFORE), icon: ICONS.coffee, text: t("Последний кофе") },
    { time: shiftTime(bed, -SCREENS_BEFORE), icon: ICONS.noScreen, text: t("Без экранов") },
    { time: bed, icon: ICONS.moon, text: t("Отбой") },
  ].map((step) => ({ ...step, past: minutesBetween(start, step.time) < passed }));
  const next = steps.findIndex(({ past }) => !past);

  return (
    <div className="relative w-full max-w-lg">
      <h2 className="text-lg font-bold">{t("Сегодня вечером")}</h2>
      <ol className="mt-4 grid grid-cols-3">
        {steps.map(({ time, icon, text, past }, index) => (
          <li
            key={text}
            aria-current={index === next ? "step" : undefined}
            className={`relative flex flex-col items-center gap-1 ${past ? "opacity-45" : ""}`}
          >
            {index > 0 && (
              <span
                aria-hidden
                className="absolute top-6 right-[calc(50%+2rem)] left-[calc(-50%+2rem)] h-px bg-white/20"
              />
            )}
            <span
              aria-hidden
              className={`grid size-12 place-items-center rounded-full ${
                index === next
                  ? "bg-primary/40 text-foreground ring-2 ring-primary"
                  : "bg-white/8 text-muted"
              }`}
            >
              <Icon path={icon} className="size-5.5" />
            </span>
            <span className="mt-2 text-xl leading-tight font-extrabold tabular-nums">{time}</span>
            <span className="text-sm text-muted">{text}</span>
          </li>
        ))}
      </ol>
    </div>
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
        <button type="submit" disabled={pending || !time} className="btn btn-primary px-4 py-2.5">
          {t("Сохранить")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn px-4 py-2.5">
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
