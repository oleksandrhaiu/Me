import "server-only";
import { CARRY_LIMIT, evaluateGate } from "@/lib/rules/gate";
import { isOpen, nextSleepWindow, sleepStatus } from "@/lib/rules/sleep";
import { addDays } from "@/lib/rules/time";
import { loadContext, unwrap } from "./context";
import type { TodayState } from "./types";

/** get_today_state(): единственное место, где вычисляется состояние дня и шлюза. */
export async function getTodayState(userId: string): Promise<TodayState> {
  const { db, now, timeZone, settings, dayDate, mode, tasksLockAt } = await loadContext(userId);

  // До ночного закрытия дня (этап 4) перенос выполняется при первом обращении за день.
  unwrap(await db.rpc("carry_over_tasks", { p_user_id: userId, p_today: dayDate }));

  const [logsResult, tasksResult] = await Promise.all([
    db
      .from("sleep_logs")
      .select()
      .eq("user_id", userId)
      .in("day_date", [dayDate, addDays(dayDate, 1)]),
    db
      .from("focus_tasks")
      .select()
      .eq("user_id", userId)
      .eq("day_date", dayDate)
      .order("created_at")
      .order("id"),
  ]);
  const logs = unwrap(logsResult) ?? [];
  const tasks = unwrap(tasksResult) ?? [];

  const log = logs.find((item) => item.day_date === dayDate);
  const sleep = sleepStatus(dayDate, log, settings, timeZone, now);
  const next = nextSleepWindow(dayDate, logs, settings, timeZone, now);

  return {
    serverTime: now.toISOString(),
    timeZone,
    dayDate,
    mode,
    gate: evaluateGate({
      mode,
      sleep,
      slotsTotal: tasks.length,
      slotsDone: tasks.filter((task) => task.status === "done").length,
      settings,
    }),
    sleep: {
      status: sleep,
      bedtimeAt: log?.bedtime_at ?? null,
      wakeAt: log?.wake_at ?? null,
      durationMinutes: log?.duration_minutes ?? null,
      goalMinutes: settings.min_sleep_minutes,
    },
    nextSleep: {
      kind: next.kind,
      opensAt: next.opensAt.toISOString(),
      closesAt: next.closesAt.toISOString(),
      isOpen: isOpen(next, now),
    },
    tasks: {
      items: tasks.map((task) => ({
        id: task.id,
        title: task.title,
        isImportant: task.is_important,
        done: task.status === "done",
        note: task.note,
        carryCount: task.carry_count,
        keepReason: task.keep_reason,
        needsDecision:
          task.status === "open" && task.carry_count >= CARRY_LIMIT && !task.keep_reason,
      })),
      locksAt: tasksLockAt.toISOString(),
      canEdit: now < tasksLockAt,
    },
  };
}
