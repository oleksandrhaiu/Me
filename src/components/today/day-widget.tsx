"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion, type Variants } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Magma } from "@/components/magma";
import { DAY_GOAL_POINTS, MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { dayGoal } from "./day-goal";
import { formatDuration } from "./format";
import { useToday } from "./today-provider";

/** День, за который уже поздравили. */
const SEEN = "me:day-done";
const RADIUS = 20;
/** Столько мышь может быть мимо, пока едет от плашки к окошку. */
const LEAVE_MS = 220;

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

/** Цель дня в углу. Под мышью, с клавиатуры или по нажатию раскрывается: откуда очки. */
export function DayWidget({ shifted }: { shifted: boolean }) {
  const { state } = useToday();
  const { dayDate, points, minutesPerPoint, gate, sleep, mode, session } = state;
  const { left, canPlay, title, note, part } = dayGoal(state);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<string | null>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  // На сервере считаем, что поздравили: иначе окошко мигнёт при загрузке.
  const seen = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(SEEN),
    () => dayDate,
  );
  if (mode === "sick" || session || state.prefs.pointsMode !== "points") return null;

  const ready = left === 0 && canPlay;
  const cheer = ready && seen !== dayDate && closed !== dayDate;

  function carryOn() {
    localStorage.setItem(SEEN, dayDate);
    setClosed(dayDate);
  }

  return (
    <aside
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
      className={`pointer-events-none fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex w-76 flex-col items-end gap-2.5 transition-[right] duration-240 ease-out md:right-6 md:bottom-6 ${
        shifted ? "xl:right-[calc(28rem+1.5rem)]" : ""
      }`}
    >
      <AnimatePresence mode="popLayout">
        {(cheer || open) && (
          <motion.div
            key={cheer ? "cheer" : "details"}
            variants={PANEL}
            initial="hidden"
            animate="shown"
            exit="gone"
            className={`pointer-events-auto w-full origin-bottom-right rounded-card p-5 shadow-2xl shadow-black/60 ${
              cheer ? "relative isolate text-white text-shadow-sm/40" : "bg-raised"
            }`}
          >
            {cheer && <Magma heat={1} />}
            {cheer ? (
              <div role="status">
                <p className="text-lg leading-tight font-bold">
                  {t("Поздравляю, база на сегодня есть")}
                </p>
                <p className="mt-2 text-sm text-white/85">
                  {t("Можно играть {0}.", formatDuration(gate.remainingMinutes))}
                  {gate.limitMinutes < gate.capMinutes &&
                    t(" Сделаешь ещё дело — времени станет больше.")}
                </p>
                <div className="mt-4 flex gap-2">
                  <Link
                    href="/games"
                    onClick={carryOn}
                    className="btn flex-1 bg-white text-center text-background text-shadow-none hover:bg-white/90"
                  >
                    {t("Играть")}
                  </Link>
                  <button
                    type="button"
                    onClick={carryOn}
                    className="btn flex-1 bg-black/35 hover:bg-black/45"
                  >
                    {t("Продолжить")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <motion.p variants={LINE} className="flex items-baseline justify-between font-bold">
                  {t("Очки за сегодня")}
                  <span className="text-xl tabular-nums">
                    {points.total}
                    <span className="text-base font-normal text-muted">
                      {" "}
                      {t("из {0}", DAY_GOAL_POINTS)}
                    </span>
                  </span>
                </motion.p>
                <motion.div
                  variants={LINE}
                  aria-hidden
                  className="mt-3 h-2 overflow-hidden rounded-full bg-white/8"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: part }}
                    transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: 0.1 }}
                    className="magma-bar h-full origin-left rounded-full"
                  />
                </motion.div>
                <dl className="mt-4 flex flex-col gap-2.5 text-sm">
                  {(
                    [
                      [t("Дела"), points.tasks],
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
                        "За дела без таймера больше {0} не дают. Дальше очки даёт фокус.",
                        MAX_UNTIMED_POINTS,
                      )
                    : gate.capMinutes > 0
                      ? t(
                          "Одно очко — {0} игры, сегодня до {1}.",
                          formatDuration(minutesPerPoint),
                          formatDuration(gate.capMinutes),
                        )
                      : t("Сегодня без игр, но стрик продлится.")}
                </motion.p>
                {canPlay && (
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
      {!cheer && (
        <button
          type="button"
          aria-expanded={open}
          onClick={(event) => {
            // Мышь уже раскрыла окошко наведением, нажатие его не закрывает.
            const byMouse = (event.nativeEvent as globalThis.PointerEvent).pointerType === "mouse";
            setOpen(byMouse || !open);
          }}
          aria-label={`${title}. ${note}`}
          className="pointer-events-auto relative isolate flex items-center gap-3 rounded-full p-1.5 text-left md:py-2 md:pr-6 md:pl-2 text-white shadow-xl shadow-black/45 transition-transform text-shadow-sm/50 hover:scale-102 active:scale-98"
        >
          <Magma heat={canPlay ? 1 : part * 0.8} />
          <span className="relative grid size-11 place-items-center md:size-12">
            <svg
              aria-hidden
              viewBox="0 0 48 48"
              className="absolute inset-0 -rotate-90"
              fill="none"
              strokeWidth="4"
            >
              <circle cx="24" cy="24" r={RADIUS} className="stroke-black/35" />
              <circle
                cx="24"
                cy="24"
                r={RADIUS}
                pathLength="1"
                strokeLinecap="round"
                strokeDasharray={`${part} 1`}
                opacity={part > 0 ? 1 : 0}
                className="stroke-[#ffe3b0] transition-[stroke-dasharray] duration-500 ease-out"
              />
            </svg>
            {left === 0 ? (
              <Icon path={ICONS.check} className="relative size-5 [stroke-width:2.4]" />
            ) : (
              <motion.span
                key={points.total}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="relative text-sm font-bold tabular-nums"
              >
                {points.total}
              </motion.span>
            )}
          </span>
          {/* На телефоне только кольцо с очками: подробности — по нажатию. */}
          <span className="relative leading-tight max-md:hidden">
            <span className="block font-bold">{title}</span>
            <span className="block text-sm text-white/85">{note}</span>
          </span>
        </button>
      )}
    </aside>
  );
}
