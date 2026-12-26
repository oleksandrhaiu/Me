import "server-only";
import { isLocale } from "@/lib/i18n";
import { languageOf, withLanguage } from "@/lib/i18n/server";
import { sendPush } from "@/lib/push/send";
import { isFocusOver } from "@/lib/rules/focus";
import { dueNotifications } from "@/lib/rules/notifications";
import { isQuiet, isWanted } from "@/lib/rules/notify-prefs";
import { zonedClock, zonedInstant } from "@/lib/rules/time";
import {
  clockToday,
  focusNotice,
  friendNotice,
  habitReminders,
  morningPlan,
  taskReminders,
} from "@/lib/rules/reminders";
import { loadContext, unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";
import type { Notice, TodayState } from "./types";

/** Заявки старше не напоминаем: о них уже знают. */
const FRIEND_DAYS = 3;
const TASKS_LEFT = ["17:00:00", "20:00:00"] as const;
/** О неотмеченных привычках напоминаем в выбранное время, а если не вышло — ещё два часа. */
const HABITS_LEFT_MS = 2 * 60 * 60_000;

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
  return [focusNotice(session)];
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
  return (people ?? []).map(friendNotice);
}

/** Для планировщика: собирает день человека и отправляет всё, что пора. */
export async function sendDueNotifications(userId: string) {
  const context = await loadContext(userId);
  const { data } = await context.db
    .from("profiles")
    .select("locale")
    .eq("user_id", userId)
    .maybeSingle();
  // Запрос пришёл от планировщика, поэтому язык берём у получателя.
  return withLanguage(languageOf(isLocale(data?.locale) ? data.locale : "en"), async () => {
    // До getTodayState: он сам закрывает фокус, у которого вышло время.
    const focus = await finishedFocus(context);
    await sendDue(context, await getTodayState(context, { past: false }), focus);
  });
}

/**
 * Отправляет всё, что пора отправить по готовому состоянию дня, и возвращает новое для показа внутри
 * приложения. Запись в журнале не даёт сделать это дважды: зовут и планировщик, и открытое приложение.
 */
export async function sendDue(
  context: TodayContext,
  state: TodayState,
  focus: ReturnType<typeof focusNotice>[] = [],
): Promise<Notice[]> {
  const { db, userId } = context;
  const { notify } = state.prefs;
  // В тихие часы молчим. План и заявки в друзья придут после них, остальное к тому времени уже не нужно.
  if (isQuiet(zonedClock(new Date(state.serverTime), state.timeZone).slice(0, 5), notify))
    return [];
  const habitsAt = clockToday(state, notify.habitsAt);
  const due = dueNotifications(state, new Date(state.serverTime), {
    tasks: {
      from: zonedInstant(state.dayDate, TASKS_LEFT[0], state.timeZone),
      to: zonedInstant(state.dayDate, TASKS_LEFT[1], state.timeZone),
    },
    habits: {
      from: new Date(habitsAt),
      to: new Date(habitsAt + HABITS_LEFT_MS),
    },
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
  const wanted = all.filter(({ kind }) => isWanted(kind, notify));
  if (wanted.length === 0) return [];
  const inserted =
    unwrap(
      await db
        .from("notification_log")
        .upsert(
          wanted.map(({ kind, title, body, sessionId, day }) => ({
            user_id: userId,
            day_date: day ?? dayOf(kind),
            kind,
            title,
            body,
            session_id: sessionId,
          })),
          {
            onConflict: "user_id,kind,day_date,session_id",
            ignoreDuplicates: true,
          },
        )
        .select("id, kind, title, body, session_id, sent_at"),
    ) ?? [];
  for (const { kind, title, body } of inserted) {
    // Не дошло одно — остальные всё равно отправляем: в журнале они уже есть, второго раза не будет.
    await sendPush(userId, { kind, title, body, ...delivery(kind) }).catch((error) =>
      console.error("Push не отправлен", error),
    );
  }
  // О сессии приложение предупреждает само, по своему таймеру.
  return inserted
    .filter(({ session_id }) => session_id === null)
    .map(({ id, kind, title, body, sent_at }) => ({
      id,
      kind: kind as Notice["kind"],
      title,
      body,
      sentAt: sent_at,
    }));
}
