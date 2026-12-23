"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToday } from "@/components/today/today-provider";
import { ANY_GAME, gameTitle } from "@/lib/games";
import { formatDuration } from "@/lib/rules/duration";
import { plural, t } from "@/lib/i18n";
import { inDesktopApp, onDesktopMenu, setDesktopMenu, type DesktopMenuItem } from "@/lib/desktop";
import {
  withFocusPaused,
  withFocusResumed,
  withFocusStarted,
  withoutFocus,
} from "@/lib/rules/optimistic";
import { hasGames, hasPoints } from "@/lib/rules/prefs";

const POMODORO = 25;
const LONG = 50;

/**
 * Меню значка в строке меню Mac (на Windows — у часов): что идёт сейчас и что с этим сделать,
 * не открывая окно. Пункты собираются из состояния дня, нажатия приходят обратно сюда.
 */
export function DesktopMenu() {
  const { state, act, now } = useToday();
  const router = useRouter();
  const { focus, session, points } = state;
  const active = focus.active;
  const task = active && state.tasks.find(({ id }) => id === active.taskId);

  const items: DesktopMenuItem[] = [];
  if (active) {
    items.push(
      {
        id: "status",
        label: `${t("Фокус")}: ${task?.title ?? active.title ?? t("Без задачи")}`,
        enabled: false,
      },
      active.resumedAt
        ? { id: "pause", label: t("Пауза") }
        : { id: "resume", label: t("Продолжить") },
      { id: "finish", label: t("Завершить фокус") },
    );
  } else if (session) {
    items.push({ id: "status", label: t("Идёт игра"), enabled: false });
  } else {
    items.push(
      { id: "focus-25", label: t("Фокус на {0}", formatDuration(POMODORO)) },
      { id: "focus-50", label: t("Фокус на {0}", formatDuration(LONG)) },
    );
  }
  const mode = state.prefs.pointsMode;
  items.push(
    { id: "-", label: "" },
    ...(hasPoints(mode)
      ? [
          {
            id: "points",
            label: t("Сегодня {0}", plural(points.total, "очко|очка|очков")),
            enabled: false,
          },
        ]
      : []),
    ...(hasGames(mode) && state.gate.remainingMinutes > 0
      ? [{ id: "games", label: t("Играть: {0}", gameTitle(state.recentGames[0] ?? ANY_GAME)) }]
      : []),
    { id: "-", label: "" },
    { id: "open", label: t("Открыть Gloria") },
    { id: "reload", label: t("Обновить страницу") },
    { id: "quit", label: t("Выйти") },
  );
  const key = JSON.stringify(items);

  useEffect(() => {
    if (inDesktopApp()) setDesktopMenu(JSON.parse(key));
  }, [key]);

  // Обработчик читает свежие данные, а подписка одна.
  const latest = useRef({ act, now, router, active: Boolean(active) });
  useEffect(() => {
    latest.current = { act, now, router, active: Boolean(active) };
  });

  useEffect(
    () =>
      onDesktopMenu((id) => {
        const { act, now, router } = latest.current;
        if (id === "pause") act("POST", "/api/focus", { action: "pause" }, withFocusPaused(now()));
        if (id === "resume")
          act("POST", "/api/focus", { action: "resume" }, withFocusResumed(now()));
        if (id === "finish") act("POST", "/api/focus", { action: "finish" }, withoutFocus);
        if (id === "games") router.push("/games");
        if (id.startsWith("focus-")) {
          const minutes = Number(id.slice(6));
          const focusId = crypto.randomUUID();
          act(
            "POST",
            "/api/focus",
            { action: "start", id: focusId, taskId: null, plannedMinutes: minutes },
            withFocusStarted(focusId, null, minutes, now()),
          );
        }
      }),
    [],
  );

  return null;
}
