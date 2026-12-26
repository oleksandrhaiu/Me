import "server-only";
import { CARRY_LIMIT, evaluateGate } from "@/lib/rules/gate";
import { isFocusOver } from "@/lib/rules/focus";
import { addDays } from "@/lib/rules/time";
import type { Difficulty } from "@/lib/rules/points";
import type { Priority } from "@/lib/rules/tasks";
import type { Remind, Repeat } from "@/lib/rules/repeat";
import { readListColor } from "@/lib/rules/list-color";
import { closesRun } from "@/lib/rules/habit-week";
import { prefsOf } from "@/lib/rules/prefs";
import { readSchedule } from "@/lib/rules/schedule";
import { readSidebar } from "@/lib/rules/sidebar";
import { isOpen, nextSleepWindow, sleepMark, type SleepKind } from "@/lib/rules/sleep";
import { morningAfter, readPlan } from "@/lib/rules/sleep-plan";
import { unwrap, type TodayContext } from "./context";
import { loadDay } from "./day";
import { finishFocus } from "./focus";
import { toRecords } from "./focus-extras";
import type { Notice, TodayState } from "./types";

/** Сколько минут после конца сессии ещё звучит сигнал. */
const EXPIRED_VISIBLE_MINUTES = 10;
/** Сколько последних сессий просматриваем, чтобы вспомнить недавние игры. */
const RECENT_SESSIONS = 30;
const RECENT_GAMES = 5;
const MAX_OLD_SUBTASKS = 200;
/** Сделанное раньше в блоке «Выполнено» своего раздела: за столько дней и не больше стольких. */
const DONE_DAYS = 30;
const MAX_OLD_DONE = 150;
/** Сколько минут уведомление показывается внутри приложения. */
const NOTICE_VISIBLE_MINUTES = 5;

const NOTHING = { data: [], error: null };

const minutesBefore = (now: Date, minutes: number) =>
  new Date(now.getTime() - minutes * 60_000).toISOString();

const daysInMonth = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();

/**
 * get_today_state(): единственное место, где вычисляется состояние дня и шлюза.
 * past: false — без сделанного в прошлые дни. Уведомлениям оно не нужно, а весит больше всего остального.
 */
export async function getTodayState(
  context: TodayContext,
  { past = true }: { past?: boolean } = {},
): Promise<TodayState> {
  const { db, userId, now, timeZone, settings, dayDate, closesAt } = context;

  const month = dayDate.slice(0, 7);
  const monthStart = `${month}-01`;
  const [
    day,
    activeResult,
    expiredResult,
    noticesResult,
    graceCount,
    emergencyCount,
    recentResult,
    plannedResult,
    presetsResult,
    subtasksResult,
    oldDoneResult,
    listsResult,
    foldersResult,
  ] = await Promise.all([
    loadDay(context, now),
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
    db
      .from("grace_days")
      .select("*", { count: "exact", head: true })
      .match({ user_id: userId, month: monthStart }),
    db
      .from("emergency_unlocks")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("day_date", monthStart)
      .lte("day_date", `${month}-${daysInMonth(month)}`),
    db
      .from("game_sessions")
      .select("game")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(RECENT_SESSIONS),
    db
      .from("focus_tasks")
      .select()
      .match({ user_id: userId, status: "open" })
      .is("archived_at", null)
      .or(`day_date.is.null,day_date.gt.${dayDate},day_date.lt.${dayDate}`)
      .order("day_date")
      .order("created_at"),
    db.from("focus_presets").select("id, title, minutes").eq("user_id", userId).order("created_at"),
    // Подзадачи, сделанные раньше: без них у дела сбился бы счёт.
    past
      ? db
          .from("focus_tasks")
          .select()
          .match({ user_id: userId, status: "done" })
          .not("parent_id", "is", null)
          .is("archived_at", null)
          .lt("day_date", dayDate)
          .order("day_date", { ascending: false })
          .limit(MAX_OLD_SUBTASKS)
      : NOTHING,
    // Сделанное в прошлые дни: каждый раздел показывает своё внизу, как сделанное сегодня.
    past
      ? db
          .from("focus_tasks")
          .select()
          .match({ user_id: userId, status: "done" })
          .is("parent_id", null)
          .is("archived_at", null)
          .lt("day_date", dayDate)
          .gte("day_date", addDays(dayDate, -DONE_DAYS))
          .order("done_at", { ascending: false })
          .limit(MAX_OLD_DONE)
      : NOTHING,
    db
      .from("task_lists")
      .select("id, title, color, folderId:folder_id")
      .eq("user_id", userId)
      .order("created_at"),
    db.from("list_folders").select("id, title, color").eq("user_id", userId).order("created_at"),
  ]);
  if (graceCount.error) throw graceCount.error;
  if (emergencyCount.error) throw emergencyCount.error;

  const { log, logs, focus, points, tasks, habits, streaks, weekendBank } = day;
  const active = unwrap(activeResult);
  const endsAt =
    active && new Date(Date.parse(active.started_at) + active.planned_minutes * 60_000);
  if (endsAt && endsAt <= now) {
    // Время сессии вышло: закрываем её, не дожидаясь планировщика, и читаем день заново.
    unwrap(
      await db.rpc("finish_game_session", {
        p_user_id: userId,
        p_now: now.toISOString(),
        p_manual: false,
      }),
    );
    return getTodayState(context, { past });
  }
  const running = focus.find((session) => !session.ended);
  if (running && isFocusOver(running, now.getTime())) {
    await finishFocus(context, now);
    return getTodayState(context, { past });
  }
  const recent = unwrap(recentResult) ?? [];
  const current = [...tasks, ...(unwrap(plannedResult) ?? [])];
  const currentIds = new Set(current.map(({ id }) => id));
  const oldSubtasks = (unwrap(subtasksResult) ?? []).filter((task) =>
    currentIds.has(task.parent_id!),
  );
  const oldDone = unwrap(oldDoneResult) ?? [];
  const expired = unwrap(expiredResult);
  const sleep = day.gate.sleep;
  const next = nextSleepWindow(dayDate, logs, settings, timeZone, now);
  const markOf = (kind: SleepKind) => {
    const mark = sleepMark(kind, dayDate, logs, settings, timeZone, now);
    return {
      day: mark.dayDate,
      state: mark.state,
      at: mark.at,
      opensAt: mark.opensAt.toISOString(),
      closesAt: mark.closesAt.toISOString(),
    };
  };
  const late =
    log?.bedtime_at && !log.wake_at
      ? morningAfter({
          bed: new Date(log.bedtime_at),
          night: dayDate,
          schedule: readSchedule(settings),
          answers: readPlan(settings.sleep_plan).answers,
          timeZone,
        })
      : null;

  return {
    serverTime: now.toISOString(),
    timeZone,
    dayDate,
    closesAt: closesAt.toISOString(),
    mode: day.gate.mode,
    grace: {
      target: day.gate.grace,
      left: Math.max(0, settings.grace_monthly_limit - (graceCount.count ?? 0)),
    },
    emergency: {
      left: Math.max(0, settings.emergency_monthly_limit - (emergencyCount.count ?? 0)),
      grantsMinutes: settings.emergency_limit_minutes,
      costStreak: settings.emergency_resets_streak
        ? (streaks.find((streak) => streak.kind === "slots")?.current ?? 0)
        : 0,
      costBankMinutes: Math.ceil(
        (weekendBank.balance_minutes * settings.emergency_bank_cost_percent) / 100,
      ),
    },
    weekendBankMinutes: weekendBank.balance_minutes,
    habits: habits.map(
      ({
        id,
        name,
        emoji,
        color,
        part,
        goal,
        unit,
        step,
        amount,
        done,
        weekdays,
        reminds,
        rest,
        skips,
        link,
        past,
        since,
        starts,
        ends,
      }) => {
        const streak = streaks.find((item) => item.habit_id === id);
        const current =
          (streak?.current ?? 0) + (done && closesRun({ weekdays, past }, dayDate) ? 1 : 0);
        const best = Math.max(streak?.best ?? 0, current);
        return {
          id,
          name,
          emoji,
          color,
          part,
          goal,
          unit,
          step,
          amount,
          done,
          streak: current,
          best,
          weekdays,
          reminds,
          rest,
          skips,
          link: link === "wake" || link === "sleep" ? link : null,
          past,
          since,
          starts,
          ends,
        };
      },
    ),
    gate: evaluateGate({
      ...day.gate,
      inSession: active !== null,
      weekendBankMinutes: weekendBank.balance_minutes,
    }),
    minutesPerPoint: settings.minutes_per_point,
    points,
    focus: {
      active: running
        ? {
            id: running.id,
            taskId: running.taskId,
            title: running.title,
            plannedMinutes: running.plannedMinutes,
            resumedAt: running.resumedAt,
            activeSeconds: running.activeSeconds,
            distractions: running.distractions,
          }
        : null,
      pomodoros: focus.filter(
        ({ ended, plannedMinutes, seconds }) =>
          ended && plannedMinutes !== null && seconds >= plannedMinutes * 60,
      ).length,
      presets: unwrap(presetsResult) ?? [],
      records: toRecords(day.sessions),
    },
    favoriteGames: settings.favorite_games ?? [],
    prefs: prefsOf(settings),
    recentGames: [...new Set(recent.flatMap(({ game }) => game ?? []))].slice(0, RECENT_GAMES),
    sleep: {
      status: sleep,
      bedtimeAt: log?.bedtime_at ?? null,
      wakeAt: log?.wake_at ?? null,
      restUntil: late?.rescue ? late.wakeAt.toISOString() : null,
      durationMinutes: log?.duration_minutes ?? null,
      goalMinutes: settings.min_sleep_minutes,
    },
    nextSleep: {
      kind: next.kind,
      opensAt: next.opensAt.toISOString(),
      closesAt: next.closesAt.toISOString(),
      isOpen: isOpen(next, now),
    },
    sleepMarks: { bed: markOf("bed"), wake: markOf("wake") },
    tasks: [...current, ...oldSubtasks, ...oldDone].map((task) => ({
      id: task.id,
      title: task.title,
      day: task.day_date,
      priority: task.priority as Priority,
      difficulty: task.difficulty as Difficulty,
      plan: task.plan,
      felt: task.felt as Difficulty | null,
      focusMinutes: Math.floor(
        focus.reduce((sum, item) => sum + (item.taskId === task.id ? item.seconds : 0), 0) / 60,
      ),
      done: task.status === "done",
      note: task.note,
      archived: task.archived_at !== null,
      pinned: task.pinned,
      tags: task.tags,
      listId: task.list_id,
      parentId: task.parent_id,
      carriedFrom: task.carried_from_date,
      doneAt: task.done_at,
      doneFrom:
        task.status !== "done"
          ? undefined
          : task.done_from === "none"
            ? null
            : (task.done_from ?? task.day_date),
      time: task.due_time?.slice(0, 5) ?? null,
      reminds: task.reminds as Remind[],
      repeat: task.repeat as Repeat | null,
      carryCount: task.carry_count,
      keepReason: task.keep_reason,
      needsDecision: task.status === "open" && task.carry_count >= CARRY_LIMIT && !task.keep_reason,
    })),
    lists: (unwrap(listsResult) ?? []).map((list) => ({
      ...list,
      color: readListColor(list.color),
    })),
    folders: (unwrap(foldersResult) ?? []).map((folder) => ({
      ...folder,
      color: readListColor(folder.color),
    })),
    sidebar: readSidebar(settings.sidebar),
    session: active &&
      endsAt && {
        id: active.id,
        startedAt: active.started_at,
        endsAt: endsAt.toISOString(),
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
