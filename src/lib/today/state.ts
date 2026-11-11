import "server-only";
import { CARRY_LIMIT, evaluateGate } from "@/lib/rules/gate";
import { isOpen, nextSleepWindow, sleepStatus } from "@/lib/rules/sleep";
import { addDays } from "@/lib/rules/time";
import { loadContext, unwrap } from "./context";
import type { Notice, TodayState } from "./types";

/** Сколько минут после конца сессии ещё звучит сигнал. */
const EXPIRED_VISIBLE_MINUTES = 10;
/** Сколько минут уведомление показывается внутри приложения. */
const NOTICE_VISIBLE_MINUTES = 5;

const minutesBefore = (now: Date, minutes: number) =>
  new Date(now.getTime() - minutes * 60_000).toISOString();

/** get_today_state(): единственное место, где вычисляется состояние дня и шлюза. */
export async function getTodayState(userId: string): Promise<TodayState> {
  const { db, now, timeZone, settings, dayDate, mode, tasksLockAt } = await loadContext(userId);

  // До ночного закрытия дня (этап 4) перенос выполняется при первом обращении за день.
  // Сессия с вышедшим временем тоже закрывается здесь, не дожидаясь планировщика.
  const [carried, finished] = await Promise.all([
    db.rpc("carry_over_tasks", { p_user_id: userId, p_today: dayDate }),
    db.rpc("finish_game_session", {
      p_user_id: userId,
      p_now: now.toISOString(),
      p_manual: false,
    }),
  ]);
  unwrap(carried);
  unwrap(finished);

  const [logsResult, tasksResult, bankResult, activeResult, expiredResult, noticesResult] =
    await Promise.all([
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
    db.from("game_bank").select("used_minutes").eq("user_id", userId).eq("day_date", dayDate),
    db.from("game_sessions").select().eq("user_id", userId).is("ended_at", null).maybeSingle(),
    db
      .from("game_sessions")
      .select("id, ended_at")
      .eq("user_id", userId)
      .in("ended_reason", ["timer", "bank_empty"])
      .gt("ended_at", minutesBefore(now, EXPIRED_VISIBLE_MINUTES))
      .order("ended_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("notification_log")
      .select("id, kind, title, body, sent_at")
      .eq("user_id", userId)
      // О сессии приложение предупреждает само, по своему таймеру.
      .is("session_id", null)
      .gt("sent_at", minutesBefore(now, NOTICE_VISIBLE_MINUTES))
      .order("sent_at"),
  ]);
  const logs = unwrap(logsResult) ?? [];
  const tasks = unwrap(tasksResult) ?? [];

  const active = unwrap(activeResult);
  const expired = unwrap(expiredResult);
  const usedMinutes = (unwrap(bankResult) ?? []).reduce((sum, bank) => sum + bank.used_minutes, 0);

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
      usedMinutes,
      inSession: active !== null,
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
    session: active && {
      id: active.id,
      startedAt: active.started_at,
      endsAt: new Date(
        Date.parse(active.started_at) + active.planned_minutes * 60_000,
      ).toISOString(),
      plannedMinutes: active.planned_minutes,
    },
    expiredSession: expired?.ended_at ? { id: expired.id, endedAt: expired.ended_at } : null,
    notices: (unwrap(noticesResult) ?? []).map((notice) => ({
      id: notice.id,
      kind: notice.kind as Notice["kind"],
      title: notice.title,
      body: notice.body,
      sentAt: notice.sent_at,
    })),
  };
}
