import { t } from "@/lib/i18n";
import { formatShortDay } from "@/components/today/format";
import type { Place, When } from "@/components/today/task-row";
import { dueNotifications, type DueNotification } from "@/lib/rules/notifications";
import {
  focusNotice,
  friendNotice,
  habitReminders,
  morningPlan,
  taskReminders,
} from "@/lib/rules/reminders";
import type { GateStatus } from "@/lib/rules/gate";
import { addDays, zonedInstant } from "@/lib/rules/time";
import type { TodayHabit, TodayState, TodayTask } from "@/lib/today/types";

/** День понарошку: настоящие язык, пояс и настройки, а задачи, привычки и игры — примеры. */
export function sampleDay(state: TodayState): TodayState {
  return {
    ...state,
    mode: "normal",
    prefs: { ...state.prefs, pointsMode: "points", goalView: "plan" },
    points: { total: 20, focus: 0, tasks: 20, habits: 0, focusMinutes: 0, untimedCapped: false },
    gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0, capMinutes: 120 },
    focus: { active: null, pomodoros: 0, presets: [], records: [] },
    session: null,
    expiredSession: null,
    notices: [],
    tasks: [],
    habits: [],
    lists: [],
    folders: [],
    sleep: { ...state.sleep, bedtimeAt: null, wakeAt: null },
  };
}

const clock = (state: TodayState, time: string, day = state.dayDate) =>
  zonedInstant(day, time, state.timeZone);

const task = (day: string | null, changes: Partial<TodayTask> = {}): TodayTask => ({
  id: "sample",
  title: t("Купить подарки"),
  day,
  priority: 0,
  difficulty: "medium",
  plan: null,
  felt: null,
  focusMinutes: 0,
  done: false,
  note: null,
  carryCount: 0,
  time: null,
  reminds: [],
  repeat: null,
  keepReason: null,
  needsDecision: false,
  archived: false,
  pinned: false,
  tags: [],
  listId: null,
  parentId: null,
  ...changes,
});

export interface TaskSample {
  name: string;
  task: TodayTask;
  when?: When;
  place?: Place;
  subtasks?: string;
  nested?: boolean;
  selected?: boolean;
  tell?: string;
}

/** Все виды строки задачи, по группам. Новый вид строки — новая запись здесь. */
export function taskSamples({ dayDate }: TodayState): { title: string; items: TaskSample[] }[] {
  const when = (shift: number): When => {
    const day = addDays(dayDate, shift);
    const tone = shift < 0 ? "late" : shift === 0 ? "today" : "plain";
    return { day, text: formatShortDay(day, dayDate, true), tone };
  };
  const at = (shift: number, changes: Partial<TodayTask> = {}) =>
    task(addDays(dayDate, shift), changes);
  const list: Place = { title: t("Дом"), color: "green" };
  const groups: { title: string; items: TaskSample[] }[] = [
    {
      title: t("Срок"),
      items: [
        { name: t("Без времени"), task: at(0) },
        { name: t("Время впереди"), task: at(0, { time: "23:59" }) },
        { name: t("С напоминанием"), task: at(0, { time: "23:59", reminds: [0, 30] }) },
        { name: t("Время прошло"), task: at(0, { time: "00:00", reminds: [0] }) },
        { name: t("Просрочено со вчера"), task: at(-1), when: when(-1) },
        { name: t("Просрочено давно"), task: at(-9, { time: "10:00" }), when: when(-9) },
        { name: t("Завтра"), task: at(1, { time: "10:00" }), when: when(1) },
        { name: t("Другой день"), task: at(12), when: when(12) },
        { name: t("Без даты"), task: task(null) },
      ],
    },
    {
      title: t("Что внутри"),
      items: [
        { name: t("Заметка"), task: at(0, { note: "…" }) },
        { name: t("Повтор"), task: at(0, { repeat: "daily" }) },
        { name: t("Подзадачи"), task: at(0), subtasks: "1/3" },
        { name: t("Подзадача"), task: at(0), nested: true },
        { name: t("Список"), task: at(0), place: list },
        { name: t("Метки"), task: at(0, { tags: [t("магазин"), t("праздник")] }) },
        {
          name: t("Всё сразу"),
          task: at(0, {
            title: t("Купить подарки всем, кого увижу на праздниках, и не забыть про упаковку"),
            time: "23:59",
            reminds: [0, 1440],
            note: "…",
            repeat: "daily",
            tags: [t("магазин")],
            priority: 3,
            difficulty: "hard",
          }),
          subtasks: "1/3",
          place: list,
        },
      ],
    },
    {
      title: t("Приоритет и очки"),
      items: [
        { name: t("Высокий"), task: at(0, { priority: 3, difficulty: "hard" }) },
        { name: t("Средний"), task: at(0, { priority: 2, difficulty: "medium" }) },
        { name: t("Низкий"), task: at(0, { priority: 1, difficulty: "easy" }) },
        { name: t("Без очков"), task: at(0, { difficulty: "none" }) },
      ],
    },
    {
      title: t("Действия"),
      items: [
        { name: t("Сделана"), task: at(0, { done: true, time: "10:00", note: "…" }) },
        { name: t("Открыта или выбрана"), task: at(0), selected: true },
        { name: t("Ответ на действие"), task: at(0), tell: t("Ссылка скопирована") },
      ],
    },
  ];
  return groups.map((group, index) => ({
    ...group,
    items: group.items.map((item, order) => ({
      ...item,
      task: { ...item.task, id: `sample-${index}-${order}` },
    })),
  }));
}

export interface NoticeSample {
  /** Когда приходит. */
  when: string;
  notice: Omit<DueNotification, "kind"> & { kind: string };
}

/**
 * Все уведомления теми же функциями, которые собирают их для телефона: меняется текст там — меняется и здесь.
 * Каждый вид из NOTIFY_KINDS должен здесь быть, это проверяет тест.
 */
export function noticeSamples(state: TodayState): NoticeSample[] {
  const day = sampleDay(state);
  const { dayDate } = state;
  const moment = (time: string, changes: Partial<TodayState> = {}): TodayState => ({
    ...day,
    ...changes,
    serverTime: clock(state, time).toISOString(),
  });
  const never = { from: new Date(0), to: new Date(0) };
  const always = { from: new Date(0), to: new Date(8.64e15) };
  const due = (changes: Partial<TodayState>, on: "tasks" | "habits" | null = null) => {
    const now = moment("12:00", { ...changes });
    return dueNotifications(now, new Date(now.serverTime), {
      tasks: on === "tasks" ? always : never,
      habits: on === "habits" ? always : never,
    });
  };
  const sleepAt = (kind: "bed" | "wake", closes: string): Partial<TodayState> => ({
    nextSleep: {
      kind,
      isOpen: true,
      opensAt: clock(state, "11:00").toISOString(),
      closesAt: clock(state, closes).toISOString(),
    },
  });
  const closed = { nextSleep: { ...state.nextSleep, isOpen: false } };
  const game = (left: number): Partial<TodayState> => ({
    ...closed,
    session: {
      id: "sample",
      startedAt: clock(state, "11:00").toISOString(),
      endsAt: new Date(clock(state, "12:00").getTime() + left * 60_000).toISOString(),
      plannedMinutes: 60,
    },
  });
  const habits = habitSamples(state).map(({ habit }) => habit);
  const water = { ...habits[0], done: false, reminds: ["12:00"] };
  const call = task(dayDate, { title: t("Позвонить маме"), time: "12:30", reminds: [0, 30] });
  const dailyAt = state.prefs.notify.dailyAt;
  const calm = { ...day.prefs, notify: { ...day.prefs.notify, quiet: false } };

  const groups: [string, NoticeSample["notice"][]][] = [
    [t("Настало время задачи"), taskReminders(moment("12:30", { tasks: [call] }))],
    [t("До задачи осталось сколько выбрано"), taskReminders(moment("12:00", { tasks: [call] }))],
    [
      t("Утром, в выбранное время"),
      morningPlan(
        moment(dailyAt, {
          prefs: calm,
          tasks: [call, task(addDays(dayDate, -1), { id: "late", title: t("Купить подарки") })],
        }),
      ),
    ],
    [
      t("Время привычки, если её ещё не отметили"),
      habitReminders(moment("12:00", { habits: [water] })),
    ],
    [
      t("Вечером, если остались привычки"),
      due({ ...closed, habits: habits.filter((habit) => !habit.done && !habit.rest) }, "habits"),
    ],
    [t("Таймер фокуса дошёл до конца"), [focusNotice({ id: "sample", title: null })]],
    [t("Открылось окно отбоя"), due(sleepAt("bed", "13:00"))],
    [t("Полчаса до конца окна отбоя"), due(sleepAt("bed", "12:30"))],
    [t("Открылось окно подъёма"), due(sleepAt("wake", "13:00"))],
    [t("Днём, если до игр не хватает очков"), due(closed, "tasks")],
    [
      t("Игры открылись"),
      due({
        ...closed,
        gate: { status: "UNLOCKED", limitMinutes: 90, remainingMinutes: 90, capMinutes: 120 },
      }),
    ],
    [t("Конец игры близко"), due(game(10))],
    [t("Конец игры совсем близко"), due(game(2))],
    [
      t("Время игры вышло"),
      due({ ...closed, expiredSession: { id: "sample", endedAt: day.serverTime } }),
    ],
    [t("Тебя зовут в друзья"), [friendNotice({ user_id: "sample", name: "Nika" })]],
  ];
  return groups.flatMap(([when, notices]) => notices.map((notice) => ({ when, notice })));
}

/** Виды строки привычки. */
export function habitSamples({ dayDate }: TodayState): { habit: TodayHabit }[] {
  const habit = (name: string, changes: Partial<TodayHabit> = {}): { habit: TodayHabit } => ({
    habit: {
      id: `sample-${name}`,
      name,
      done: false,
      streak: 0,
      best: 0,
      weekdays: null,
      rest: false,
      link: null,
      past: [false, false, false, false, false, false],
      ...changes,
    },
  });
  const past = [true, true, false, true, true, true];
  return [
    habit(t("Не отмечена")),
    habit(t("Отмечена, стрик"), { done: true, streak: 12, best: 20, past }),
    habit(t("Цель числом"), { goal: 8, step: 1, amount: 3, unit: t("стаканов"), color: "blue" }),
    habit(t("Напоминания"), { reminds: ["09:00", "20:00"], streak: 3, past }),
    habit(t("Со смайликом и цветом"), { emoji: "📚", color: "violet", streak: 5, past }),
    habit(t("Три раза в неделю"), { weekdays: { times: 3 }, streak: 2 }),
    habit(t("Пропущена сегодня"), { skips: [dayDate], streak: 7, past }),
    habit(t("Сегодня выходной"), { rest: true, streak: 4, past }),
  ];
}

const GATES: Record<GateStatus, () => Partial<TodayState["gate"]>> = {
  LOCKED_TASKS: () => ({}),
  LOCKED_SLEEP: () => ({}),
  UNLOCKED: () => ({ limitMinutes: 90, remainingMinutes: 60 }),
  PENALTY: () => ({ limitMinutes: 45, remainingMinutes: 45, capMinutes: 45 }),
  OVERRIDDEN: () => ({ limitMinutes: 60, remainingMinutes: 60, capMinutes: 60 }),
  IN_SESSION: () => ({ limitMinutes: 90, remainingMinutes: 60 }),
  EXHAUSTED: () => ({ limitMinutes: 90 }),
  REST: () => ({}),
};
export const gateStatuses = Object.keys(GATES) as GateStatus[];

/** Название состояния игр: Record не даст забыть новое. */
export const gateName = (status: GateStatus): string =>
  ({
    LOCKED_TASKS: t("Не хватает очков"),
    LOCKED_SLEEP: t("Сон не отмечен"),
    UNLOCKED: t("Можно играть"),
    PENALTY: t("После срыва сна"),
    OVERRIDDEN: t("Экстренный доступ"),
    IN_SESSION: t("Идёт игра"),
    EXHAUSTED: t("Всё сыграно"),
    REST: t("Больничный"),
  })[status];

export function gateDay(state: TodayState, status: GateStatus, now: number): TodayState {
  const day = sampleDay(state);
  return {
    ...day,
    mode: status === "REST" ? "sick" : "normal",
    points: { ...day.points, total: status.startsWith("LOCKED") ? 20 : 45 },
    gate: { ...day.gate, ...GATES[status](), status },
    session:
      status === "IN_SESSION"
        ? {
            id: "sample",
            startedAt: new Date(now - 20 * 60_000).toISOString(),
            endsAt: new Date(now + 40 * 60_000).toISOString(),
            plannedMinutes: 60,
          }
        : null,
  };
}

export const FOCUS = ["idle", "running", "paused", "stopwatch"] as const;
export type FocusSample = (typeof FOCUS)[number];
export const focusName = (key: FocusSample): string =>
  ({
    idle: t("Не начат"),
    running: t("Идёт"),
    paused: t("Пауза"),
    stopwatch: t("Секундомер"),
  })[key];

export function focusDay(state: TodayState, key: FocusSample, now: number): TodayState {
  const day = sampleDay(state);
  if (key === "idle") return day;
  return {
    ...day,
    focus: {
      ...day.focus,
      pomodoros: 2,
      active: {
        id: "sample",
        taskId: null,
        title: t("Купить подарки"),
        distractions: [],
        plannedMinutes: key === "stopwatch" ? null : 25,
        resumedAt: key === "paused" ? null : new Date(now).toISOString(),
        activeSeconds: 8 * 60,
      },
    },
  };
}

/** Окно отметки сна открыто: отбой с запасом, отбой впритык и подъём. */
export function sleepDays(state: TodayState, now: number): { name: string; day: TodayState }[] {
  const open = (kind: "bed" | "wake", left: number): TodayState => ({
    ...sampleDay(state),
    nextSleep: {
      kind,
      isOpen: true,
      opensAt: new Date(now - 60 * 60_000).toISOString(),
      closesAt: new Date(now + left * 60_000).toISOString(),
    },
  });
  return [
    { name: t("Открылось окно отбоя"), day: open("bed", 90) },
    { name: t("Открылось окно подъёма"), day: open("wake", 60) },
  ];
}
