"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatDuration, formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";
import type { SleepKind } from "@/lib/rules/sleep";
import type { Coach } from "@/lib/rules/sleep-plan";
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
      className="pointer-events-none absolute inset-x-0 top-0 h-160 light:opacity-50 bg-[radial-gradient(closest-side,rgb(94_92_230/0.3),transparent)]"
    >
      {STARS.map(([left, top, size]) => (
        <span
          key={left}
          style={{ left: `${left}%`, top: `${top}%`, width: size * 1.5, height: size * 1.5 }}
          className="absolute rounded-full bg-foreground/60 light:hidden"
        />
      ))}
    </div>
  );
}

/**
 * Верх экрана сна: когда лечь или встать, почему так и одна кнопка — отметка, которую сейчас можно
 * сделать. С опозданием отметить тоже можно, но кнопка уже не главная.
 */
export function SleepHero({
  coach,
  manual,
}: {
  coach: Coach;
  /** Последняя ночь записана вручную: подъём у неё не поправляют. */
  manual: boolean;
}) {
  const { state } = useToday();
  const { isBed, isOpen, resting, title, target, hint, missed, mark, pending, error } =
    useNextMark();
  const iso = (at: string) => formatTime(at, state.timeZone);
  const time = (at: Date) => iso(at.toISOString());
  const marks = ACTIONS.map((action) => ({ ...action, ...state.sleepMarks[action.kind] }));
  const open = marks.filter((item) => item.state === "open");
  const late = marks.filter((item) => item.state === "late");

  // Утреннее окно открыто — главное подъём, о вечере поговорим потом.
  const morning = isOpen && !isBed;
  const asleep = coach.kind === "asleep";
  const now = coach.kind === "late";
  const sun = morning || asleep;
  const [head, value, text] = morning
    ? [title, target, hint]
    : asleep
      ? [
          t("Подъём"),
          time(coach.wakeAt),
          coach.rescue
            ? t("Поставь будильник и спи. Выйдет {0}", formatDuration(coach.sleep))
            : t("Поставь будильник и спи"),
        ]
      : now
        ? [t("Пора спать"), formatDuration(coach.sleep), t("сна, если лечь сейчас")]
        : coach.kind === "drift"
          ? [t("Режим съехал на"), formatDuration(coach.drift), null]
          : [t("Ложись сегодня в"), time(coach.bedAt), null];

  // Отбой правят у ночи, которая идёт, а утром — у той, что закончилась.
  const marked = state.sleepMarks.bed;
  const past =
    manual || open.length > 0 || now ? null : state.sleep.wakeAt && state.sleep.bedtimeAt;
  const bedAt = marked.state === "done" ? marked.at : past;

  return (
    <section
      aria-label={t("Сон сейчас")}
      className="relative flex flex-col items-center gap-6 pt-2 pb-8 text-center md:pt-6"
    >
      <div>
        <p className="flex items-center justify-center gap-2 text-lg font-bold">
          <SleepIcon isBed={!sun} className={`size-5 ${sun ? "text-amber" : "text-primary"}`} />
          {head}
        </p>
        <p className="mt-1 text-6xl leading-none font-extrabold tracking-tight tabular-nums md:text-8xl">
          {value}
        </p>
        {text && <p className="mt-3 text-muted">{text}</p>}
        {/* Сколько можно доспать, написано ниже, в плане до утра. */}
        {!morning && (!asleep || coach.rescue) && (!now || coach.rescue) && (
          <p className="mx-auto mt-3 max-w-xl leading-relaxed text-balance">
            <Advice coach={coach} time={time} />
          </p>
        )}
        {/* Одна тихая строка: отметка принята. Ночью она уже не нужна, время видно в «Ночах». */}
        {!now && state.sleepMarks[asleep ? "bed" : "wake"].state === "done" && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted">
            <Icon path={ICONS.check} className="size-3.5 text-done" />
            {asleep
              ? t("Отбой в {0}", iso(state.sleepMarks.bed.at!))
              : t("Подъём в {0}", iso(state.sleepMarks.wake.at!))}
          </p>
        )}
        {missed && !now && <p className="mt-2 text-sm text-glow">{missed}</p>}
      </div>

      {coach.kind === "drift" && !morning && (
        <Realign late={coach.drift} main={open.length === 0} />
      )}
      {open.map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          disabled={pending}
          onClick={() => mark(kind)}
          className={`btn btn-lg snow-cap ${resting ? "" : "btn-primary"}`}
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
            className={`btn ${open.length === 0 ? "btn-lg snow-cap" : "min-h-11"}`}
          >
            {label}
          </button>
          <p className="text-sm text-muted">{t("Ночь не засчитается")}</p>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {bedAt && (
        <TimeFix
          key={bedAt}
          ask={t("Лёг позже, чем отметил?")}
          question={t("Отбой в {0}. Во сколько лёг на самом деле?", iso(bedAt))}
          label={t("Во сколько лёг")}
          path="/api/sleep/bed"
          fromNow={asleep}
        />
      )}
      {state.sleep.wakeAt && !asleep && !manual && !(isOpen && isBed) && !now && (
        <TimeFix
          key="wake"
          ask={t("Встал раньше, чем отметился?")}
          question={t("Отмечено в {0}. Во сколько встал на самом деле?", iso(state.sleep.wakeAt))}
          label={t("Во сколько встал")}
          path="/api/sleep/wake"
        />
      )}
    </section>
  );
}

/** Почему именно такое время: по прошлым ночам, а не общими словами. */
function Advice({ coach, time }: { coach: Coach; time: (at: Date) => string }) {
  const { kind, last, early, debt, sleepIn, wakeAt, rescue } = coach;
  const wake = time(wakeAt);
  if (rescue && sleepIn) {
    return rescue.work
      ? t(
          "Мало, но позже не успеешь. Можешь прийти позже — поспи до {0}. За руль не садись",
          time(sleepIn),
        )
      : t("Поспи подольше, но встань не позже {0}", time(sleepIn));
  }
  if (kind === "drift") return t("Вернём прежний график шагами по 15 минут за ночь");
  if (kind === "short" && last) {
    return early > 0
      ? t(
          "Прошлой ночью вышло {0}, поэтому на {1} раньше",
          formatDuration(last.minutes),
          formatDuration(early),
        )
      : t("Прошлой ночью вышло {0}. Встань в {1}", formatDuration(last.minutes), wake);
  }
  if (kind === "debt") {
    return early > 0
      ? t(
          "За неделю не хватило {0}, поэтому на {1} раньше",
          formatDuration(debt),
          formatDuration(early),
        )
      : t("За неделю не хватило {0} сна", formatDuration(debt));
  }
  if (kind === "step") return t("Шаг к твоей цели. Встань в {0}", wake);
  if (kind === "empty") return t("Отметь отбой вечером и подъём утром");
  return t("Ты в режиме. Встань в {0}", wake);
}

/** Режим уехал: график ставится туда, где человек сейчас, и шагами идёт обратно. */
function Realign({ late, main }: { late: number; main: boolean }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (await run("POST", "/api/sleep/plan", { late })) router.refresh();
        }}
        className={`btn min-h-11 px-6 ${main ? "btn-primary" : ""}`}
      >
        {t("Вернуть режим шагами")}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Отметка не совпала с жизнью: встал раньше или не смог уснуть. Тихая строка под кнопками, время
 * отметки меняется на своё.
 */
function TimeFix({
  ask,
  question,
  label,
  path,
  fromNow = false,
}: {
  ask: string;
  question: string;
  label: string;
  path: string;
  /** Поле начинается с текущего времени: «ещё не сплю, ложусь сейчас». */
  fromNow?: boolean;
}) {
  const { state } = useToday();
  const now = useServerNow();
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!time) return;
    if (await run("PATCH", path, { time })) {
      setOpen(false);
      router.refresh();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setTime(fromNow ? formatTime(new Date(now).toISOString(), state.timeZone) : "");
          setOpen(true);
        }}
        className="relative text-sm text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline pointer-coarse:min-h-11"
      >
        {ask}
      </button>
    );
  }
  return (
    <form onSubmit={save} className="relative flex flex-col items-center gap-2">
      <p className="text-sm text-muted">{question}</p>
      <div className="flex items-center gap-2">
        <input
          type="time"
          aria-label={label}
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
