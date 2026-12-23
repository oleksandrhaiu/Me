"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion, type Variants } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { DockItem } from "@/components/shell/dock";
import { DAY_GOAL_POINTS, MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { flyTo, hasFlying } from "./fly-points";
import { dayGoal, goalHint } from "./day-goal";
import { formatDuration, formatPoints } from "./format";
import { useToday } from "./today-provider";
import { hasPoints, hasGames } from "@/lib/rules/prefs";

/** День, за который уже поздравили. */
const SEEN = "me:day-done";
const RADIUS = 20;
/** Столько мышь может быть мимо, пока едет от плашки к окошку. */
const LEAVE_MS = 220;
/** Столько плашка видна после выполненного дела. */
const FLASH_MS = 5000;
/** За столько плашка вырастает. */
const RISE_MS = 260;

/** Окошко вырастает из плашки, строки появляются одна за другой. */
const PANEL: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.86 },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 420, damping: 30, staggerChildren: 0.035 },
  },
  gone: { opacity: 0, y: 10, scale: 0.94, transition: { duration: 0.14 } },
};
const LINE: Variants = { hidden: { opacity: 0, y: 8 }, shown: { opacity: 1, y: 0 } };

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/**
 * Цель дня — плавающая плашка-ачивка. Не висит всегда: всплывает, когда очков стало больше
 * («+10 очков»), и уходит сама. По нажатию раскрывается: откуда очки. В режиме «План» считает
 * свой план из настроек, в режиме «С играми» — до игр.
 */
export function DayWidget() {
  const { state } = useToday();
  const { dayDate, points, minutesPerPoint, gate, sleep, mode, session, prefs } = state;
  const goal = dayGoal(state);
  const games = hasGames(prefs.pointsMode);
  // Без игр считать до них нечего: остаётся план.
  const plan = prefs.goalView === "plan" || !games;
  const target = plan ? prefs.dayPlan : DAY_GOAL_POINTS;
  const left = plan ? Math.max(0, target - points.total) : goal.left;
  const part = plan ? Math.min(1, points.total / target) : goal.part;
  const { canPlay } = goal;
  const title = plan
    ? left > 0
      ? t("{0} из {1}", points.total, target)
      : t("План выполнен")
    : goal.title;
  // Пока цели нет, вместо общих слов — сколько примерно дел добрать.
  const note =
    left > 0 && (plan || !canPlay)
      ? goalHint(left)
      : plan
        ? t("{0} за сегодня", formatPoints(points.total))
        : goal.note;
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(false);
  const [gain, setGain] = useState(0);
  const [total, setTotal] = useState(points.total);
  const [held, setHeld] = useState<number | null>(null);
  if (total !== points.total) {
    setTotal(points.total);
    if (points.total > total) {
      setGain(points.total - total);
      setFlash(true);
      // Кружок ещё летит: число в плашке меняется, когда он долетит.
      setHeld(state.sidebar.show["extra:fly"] !== "never" && hasFlying() ? total : null);
    } else setHeld(null);
  }
  const disc = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (held === null) return;
    // Плашка сначала вырастает: цель меряем, когда она встала на место.
    let stop: (() => void) | undefined;
    const land = () => setHeld(null);
    const timer = setTimeout(() => {
      if (disc.current) stop = flyTo(disc.current, land);
      else land();
    }, RISE_MS);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [held]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(false), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash, total]);
  const [closed, setClosed] = useState<string | null>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const box = useRef<HTMLElement>(null);
  // Чем нажали, видно по pointerdown: у click в Safari касание пальцем тоже «мышь».
  const pressedBy = useRef("");
  // Нажатие мимо закрывает: в Safari кнопки не получают фокус, и blur не случается.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  // На сервере считаем, что поздравили: иначе окошко мигнёт при загрузке.
  const seen = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(SEEN),
    () => dayDate,
  );
  if (mode === "sick" || session || !hasPoints(prefs.pointsMode) || prefs.goalView === "off") {
    return null;
  }

  const ready = left === 0 && canPlay;
  const cheer = !plan && ready && seen !== dayDate && closed !== dayDate;

  function carryOn() {
    localStorage.setItem(SEEN, dayDate);
    setClosed(dayDate);
  }

  return (
    <DockItem order="goal" quiet>
      <aside
        ref={box}
        aria-label={t("Цель дня")}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
        onPointerEnter={(event) => {
          clearTimeout(leaving.current);
          if (event.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse") return;
          leaving.current = setTimeout(() => setOpen(false), LEAVE_MS);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        className="pointer-events-none flex w-76 max-w-full flex-col items-end gap-2.5"
      >
        <AnimatePresence mode="popLayout">
          {(cheer || open) && (
            <motion.div
              key={cheer ? "cheer" : "details"}
              variants={PANEL}
              initial="hidden"
              animate="shown"
              exit="gone"
              className="pointer-events-auto w-full origin-bottom-right rounded-card bg-raised p-5 shadow-2xl shadow-shade/60"
            >
              {cheer ? (
                <div role="status">
                  <p className="text-lg leading-tight font-bold">
                    {t("Поздравляю, база на сегодня есть")}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {t("Можно играть {0}.", formatDuration(gate.remainingMinutes))}
                    {gate.limitMinutes < gate.capMinutes &&
                      t(" Сделаешь ещё задачу — времени станет больше.")}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Link
                      href="/games"
                      onClick={carryOn}
                      className="btn btn-primary flex-1 text-center"
                    >
                      {t("Играть")}
                    </Link>
                    <button
                      type="button"
                      onClick={carryOn}
                      className="btn flex-1 bg-foreground/8 hover:bg-foreground/12"
                    >
                      {t("Продолжить")}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <motion.p
                    variants={LINE}
                    className="flex items-baseline justify-between font-bold"
                  >
                    {t("Очки за сегодня")}
                    <span className="text-xl tabular-nums">
                      {points.total}
                      <span className="text-base font-normal text-muted">
                        {" "}
                        {t("из {0}", target)}
                      </span>
                    </span>
                  </motion.p>
                  <motion.div
                    variants={LINE}
                    aria-hidden
                    className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/8"
                  >
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: part }}
                      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: 0.1 }}
                      className="goal-bar h-full origin-left rounded-full"
                    />
                  </motion.div>
                  <dl className="mt-4 flex flex-col gap-2.5 text-sm">
                    {(
                      [
                        [t("Задачи"), points.tasks],
                        [t("Фокус"), points.focus],
                        [t("Привычки"), points.habits],
                      ] as const
                    ).map(([name, value]) => (
                      <motion.div key={name} variants={LINE} className="flex justify-between">
                        <dt className="text-muted">{name}</dt>
                        <dd className="font-bold tabular-nums">{value}</dd>
                      </motion.div>
                    ))}
                    <motion.div variants={LINE} className="flex justify-between">
                      <dt className="text-muted">{t("Подъём")}</dt>
                      <dd className="font-bold">
                        {sleep.status === "pending" ? (
                          <Link href="/sleep" className="text-primary hover:underline">
                            {t("Отметить")}
                          </Link>
                        ) : sleep.status === "ok" ? (
                          t("вовремя")
                        ) : (
                          t("не по графику")
                        )}
                      </dd>
                    </motion.div>
                  </dl>
                  <motion.p variants={LINE} className="mt-4 text-xs leading-relaxed text-muted">
                    {points.untimedCapped
                      ? t(
                          "За задачи без таймера больше {0} не дают. Дальше очки даёт фокус.",
                          MAX_UNTIMED_POINTS,
                        )
                      : gate.capMinutes > 0
                        ? t(
                            "Одно очко — {0} игры, сегодня до {1}.",
                            formatDuration(minutesPerPoint),
                            formatDuration(gate.capMinutes),
                          )
                        : games
                          ? t("Сегодня без игр, но стрик продлится.")
                          : t("Хороший день — от {0} очков.", DAY_GOAL_POINTS)}
                  </motion.p>
                  {!plan && canPlay && (
                    <motion.div variants={LINE}>
                      <Link href="/games" className="btn btn-primary mt-4 block text-center">
                        {t("Играть")}
                      </Link>
                    </motion.div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {!cheer && (flash || open) && (
            <motion.button
              key="pill"
              initial={{ opacity: 0, y: 16, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              type="button"
              aria-expanded={open}
              onPointerDown={(event) => {
                pressedBy.current = event.pointerType;
              }}
              onClick={() => {
                // Мышь уже раскрыла окошко наведением, нажатие его не закрывает.
                setOpen(pressedBy.current === "mouse" || !open);
                pressedBy.current = "";
              }}
              aria-label={`${title}. ${note}`}
              className="pointer-events-auto flex items-center gap-3 rounded-full bg-raised py-2 pr-6 pl-2 text-left shadow-xl ring-1 shadow-shade/45 ring-foreground/8 transition-transform ring-inset hover:scale-102 active:scale-98"
            >
              <span ref={disc} className="relative grid size-11 place-items-center md:size-12">
                <svg
                  aria-hidden
                  viewBox="0 0 48 48"
                  className="absolute inset-0 -rotate-90"
                  fill="none"
                  strokeWidth="4"
                >
                  <circle cx="24" cy="24" r={RADIUS} className="stroke-foreground/10" />
                  <circle
                    cx="24"
                    cy="24"
                    r={RADIUS}
                    pathLength="1"
                    strokeLinecap="round"
                    strokeDasharray={`${held === null ? part : Math.min(1, held / target)} 1`}
                    opacity={part > 0 ? 1 : 0}
                    className="stroke-primary transition-[stroke-dasharray] duration-500 ease-out"
                  />
                </svg>
                {left === 0 && held === null ? (
                  // Набрано — кружок залит цветом темы.
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                    className="relative grid size-full place-items-center rounded-full bg-primary text-background"
                  >
                    <Icon path={ICONS.check} className="size-5 [stroke-width:2.4]" />
                  </motion.span>
                ) : (
                  <motion.span
                    key={held ?? points.total}
                    initial={{ scale: 1.35 }}
                    animate={{ scale: 1 }}
                    className="relative text-sm font-bold tabular-nums"
                  >
                    {held ?? points.total}
                  </motion.span>
                )}
              </span>
              <span className="relative leading-tight">
                <span className="block font-bold whitespace-nowrap">{title}</span>
                <span className="block text-sm whitespace-nowrap text-muted">{note}</span>
              </span>
              {flash && gain > 0 && (
                // Как ачивка: сколько только что прибавилось.
                <motion.span
                  key={total}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative -mr-2 ml-1 rounded-full bg-primary/15 px-2.5 py-1 text-sm font-bold whitespace-nowrap text-primary tabular-nums"
                >
                  +{formatPoints(gain)}
                </motion.span>
              )}
            </motion.button>
          )}
        </AnimatePresence>
      </aside>
    </DockItem>
  );
}
