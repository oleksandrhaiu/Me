import "server-only";
import { withEmoji } from "@/lib/rules/emoji";
import { isLocale, t } from "@/lib/i18n";
import { languageOf, withLanguage } from "@/lib/i18n/server";
import { sendPush } from "@/lib/push/send";
import { dailyPlan } from "@/lib/rules/daily-plan";
import { isFocusOver } from "@/lib/rules/focus";
import { isIdle } from "@/lib/rules/habit-week";
import { dueNotifications } from "@/lib/rules/notifications";
import { dailyTime, isQuiet, isWanted } from "@/lib/rules/notify-prefs";
import { addDays, zonedClock, zonedInstant } from "@/lib/rules/time";
import { loadContext, unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";
import type { TodayState } from "./types";
import { formatShortDay } from "@/components/today/format";

/** Напоминание опоздало больше чем на столько — уже не шлём. */
const LATE_MS = 30 * 60_000;

/** Время напоминания пришло и ещё не устарело. */
const isTime = (sendAt: number, now: number) => now >= sendAt && now - sendAt <= LATE_MS;

/** Дела со временем и напоминанием, которым пора напомнить. */
function taskReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  return state.tasks.flatMap((task) => {
    if (task.done || task.archived || !task.day || !task.time) return [];
    const at = zonedInstant(task.day, task.time, state.timeZone).getTime();
    // Пора сразу двум — говорим один раз, ближайшим к сроку.
    const minutes = (task.reminds ?? []).find((item) => isTime(at - item * 60_000, now));
    if (minutes === undefined) return [];
    const when = `${formatShortDay(task.day, state.dayDate)}, ${task.time}`;
    return [
      {
        kind: `task:${task.id}:${minutes}`,
        title: task.title,
        body: when,
        sessionId: null,
        day: task.day,
      },
    ];
  });
}

/** Когда сегодня будет столько времени. До закрытия дня — это уже ночь следующей даты. */
function clockToday(state: TodayState, time: string): number {
  const closes = zonedClock(new Date(state.closesAt), state.timeZone);
  const dayStart = zonedInstant(state.dayDate, closes, state.timeZone).getTime();
  const at = zonedInstant(state.dayDate, time, state.timeZone).getTime();
  return at < dayStart
    ? zonedInstant(addDays(state.dayDate, 1), time, state.timeZone).getTime()
    : at;
}

/** Привычки со своим временем: ещё не отмечены, а время пришло. */
function habitReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  return state.habits.flatMap((habit) => {
    if (habit.done || isIdle(habit, state.dayDate)) return [];
    const time = habit.reminds?.findLast((item) => isTime(clockToday(state, item), now));
    if (!time) return [];
    const body = t("Пора отметить привычку");
    return [
      {
        kind: `habit:${habit.id}:${time.replace(":", "")}`,
        title: withEmoji(habit),
        body,
        sessionId: null,
      },
    ];
  });
}

/** Заявки старше не напоминаем: о них уже знают. */
const FRIEND_DAYS = 3;
const TASKS_LEFT = ["17:00:00", "20:00:00"] as const;
/** О неотмеченных привычках напоминаем в выбранное время, а если не вышло — ещё два часа. */
const HABITS_LEFT_MS = 2 * 60 * 60_000;

/** Утром в выбранное время: что на сегодня и что просрочено (rules/daily-plan.ts). */
function morningPlan(state: TodayState) {
  const now = Date.parse(state.serverTime);
  const sendAt = clockToday(state, dailyTime(state.prefs.notify));
  if (now < sendAt || now - sendAt > LATE_MS) return [];
  const plan = dailyPlan(state.tasks, state.dayDate);
  return plan ? [{ kind: "daily", ...plan, sessionId: null }] : [];
}

/** Куда ведёт нажатие и сколько минут уведомление ещё нужно, если телефон был не в сети. */
function delivery(kind: string): { url?: string; minutes?: number } {
  const [name, id] = kind.split(":");
  if (name === "task") return { url: `/?task=${id}`, minutes: 120 };
  if (name === "daily") return { minutes: 360 };
  if (name === "habit" || name === "habits_left") return { url: "/habits", minutes: 120 };
  if (name === "friend") return { url: "/people", minutes: 360 };
  if (name === "focus") return { url: "/focus" };
  if (name.startsWith("bed_") || name === "wake_open") return { url: "/sleep" };
  return {};
}

/**
 * Идёт ли фокус, чьё время вышло. Если приложение открыто, оно завершает фокус само и само об этом
 * говорит, поэтому сюда попадает только фокус, за которым никто не смотрит.
 */
async function finishedFocus({ db, userId, now }: TodayContext) {
  const session = unwrap(
    await db
      .from("focus_sessions")
      .select("id, title, planned_minutes, resumed_at, active_seconds")
      .eq("user_id", userId)
      .is("ended_at", null)
      .not("planned_minutes", "is", null)
      .maybeSingle(),
  );
  const over =
    session &&
    isFocusOver(
      {
        plannedMinutes: session.planned_minutes,
        resumedAt: session.resumed_at,
        activeSeconds: session.active_seconds,
      },
      now.getTime(),
    );
  if (!over) return [];
  const body = session.title ?? t("Сделай перерыв");
  return [{ kind: `focus:${session.id}`, title: t("Фокус завершён"), body, sessionId: null }];
}

/** Заявки в друзья, на которые ещё не ответили. О каждом человеке говорим один раз. */
async function friendRequests({ db, userId, now }: TodayContext) {
  const pending =
    unwrap(
      await db
        .from("friendships")
        .select("user_id")
        .eq("friend_id", userId)
        .is("accepted_at", null)
        .gt("created_at", new Date(now.getTime() - FRIEND_DAYS * 86_400_000).toISOString()),
    ) ?? [];
  if (pending.length === 0) return [];
  const kinds = pending.map(({ user_id }) => `friend:${user_id}`);
  const told = unwrap(
    await db.from("notification_log").select("kind").eq("user_id", userId).in("kind", kinds),
  );
  const fresh = pending.filter(
    ({ user_id }) => !told?.some(({ kind }) => kind === `friend:${user_id}`),
  );
  if (fresh.length === 0) return [];
  const people = unwrap(
    await db
      .from("profiles")
      .select("user_id, name")
      .in(
        "user_id",
        fresh.map(({ user_id }) => user_id),
      ),
  );
  return (people ?? []).map(({ user_id, name }) => ({
    kind: `friend:${user_id}`,
    title: t("Заявка в друзья"),
    body: name,
    sessionId: null,
  }));
}

/** Отправляет всё, что пора отправить. Запись в журнале не даёт сделать это дважды. */
export async function sendDueNotifications(userId: string) {
  const context = await loadContext(userId);
  const { data } = await context.db
    .from("profiles")
    .select("locale")
    .eq("user_id", userId)
    .maybeSingle();
  // Запрос пришёл от планировщика, поэтому язык берём у получателя.
  return withLanguage(languageOf(isLocale(data?.locale) ? data.locale : "en"), () => send(context));
}

async function send(context: TodayContext) {
  const { db, userId } = context;
  // До getTodayState: он сам закрывает фокус, у которого вышло время.
  const focus = await finishedFocus(context);
  const state = await getTodayState(context);
  const { notify } = state.prefs;
  // В тихие часы молчим. План и заявки в друзья придут после них, остальное к тому времени уже не нужно.
  if (isQuiet(zonedClock(new Date(state.serverTime), state.timeZone).slice(0, 5), notify)) return;
  const habitsAt = clockToday(state, notify.habitsAt);
  const due = dueNotifications(state, new Date(state.serverTime), {
    tasks: {
      from: zonedInstant(state.dayDate, TASKS_LEFT[0], state.timeZone),
      to: zonedInstant(state.dayDate, TASKS_LEFT[1], state.timeZone),
    },
    habits: { from: new Date(habitsAt), to: new Date(habitsAt + HABITS_LEFT_MS) },
  });

  // Ночь и срок задачи могут прийтись на полночь: в журнале у них своя дата, иначе после смены дня
  // то же самое ушло бы ещё раз.
  const night = state.sleepMarks.bed.day;
  const dayOf = (kind: string) => (kind.startsWith("bed_") ? night : state.dayDate);
  const all: {
    kind: string;
    title: string;
    body: string;
    sessionId: string | null;
    day?: string;
  }[] = [
    ...due,
    ...taskReminders(state),
    ...habitReminders(state),
    ...morningPlan(state),
    ...focus,
    ...(notify.friends ? await friendRequests(context) : []),
  ];
  for (const { kind, title, body, sessionId, day } of all) {
    if (!isWanted(kind, notify)) continue;
    const inserted = unwrap(
      await db
        .from("notification_log")
        .upsert(
          {
            user_id: userId,
            day_date: day ?? dayOf(kind),
            kind,
            title,
            body,
            session_id: sessionId,
          },
          { onConflict: "user_id,kind,day_date,session_id", ignoreDuplicates: true },
        )
        .select("id"),
    );
    if (inserted?.length) await sendPush(userId, { kind, title, body, ...delivery(kind) });
  }
}
