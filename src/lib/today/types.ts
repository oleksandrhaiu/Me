import type { Part } from "@/lib/rules/habit-part";
import type { Schedule } from "@/lib/rules/habit-days";
import type { DayMode, Gate, GraceTarget } from "@/lib/rules/gate";
import type { FocusTimer } from "@/lib/rules/focus";
import type { Prefs } from "@/lib/rules/prefs";
import type { NotificationKind } from "@/lib/rules/notifications";
import type { Difficulty, Points } from "@/lib/rules/points";
import type { Priority } from "@/lib/rules/tasks";
import type { Remind, Repeat } from "@/lib/rules/repeat";
import type { ListColor } from "@/lib/rules/list-color";
import type { Sidebar } from "@/lib/rules/sidebar";
import type { SleepKind, SleepMark, SleepStatus } from "@/lib/rules/sleep";

export interface TodayTask {
  id: string;
  title: string;
  /** Логический день или null, если дата не назначена. */
  day: string | null;
  priority: Priority;
  difficulty: Difficulty;
  plan: string | null;
  felt: Difficulty | null;
  focusMinutes: number;
  done: boolean;
  note: string | null;
  carryCount: number;
  /** Время «18:30» в часовом поясе профиля. */
  time?: string | null;
  /** За сколько минут напомнить. */
  /** За сколько минут напомнить, по возрастанию. */
  reminds?: Remind[];
  repeat?: Repeat | null;
  /** Когда сделано. */
  doneAt?: string | null;
  /** Где дело лежало до отметки: день или null без даты. Только у сделанных. */
  doneFrom?: string | null;
  /** С какого дня перенесено на сегодня. */
  carriedFrom?: string | null;
  keepReason: string | null;
  needsDecision: boolean;
  archived: boolean;
  pinned: boolean;
  tags: string[];
  listId: string | null;
  /** Главное дело, если это подзадача. */
  parentId: string | null;
}

export interface ListFolder {
  id: string;
  title: string;
  /** Цвет значка, null — серый (rules/list-color.ts). */
  color: ListColor | null;
}

export interface TaskList extends ListFolder {
  folderId: string | null;
}

export interface TodayHabit {
  id: string;
  name: string;
  /** Смайлик перед названием. */
  emoji?: string | null;
  /** Цвет кольца и отметок (rules/list-color.ts). null — цвет «сделано». */
  color?: ListColor | null;
  /** Время дня: на него делится список (rules/habit-part.ts). */
  part?: Part | null;
  /** Цель числом, единица и шаг нажатия. goal null — обычная отметка. */
  goal?: number | null;
  unit?: string | null;
  step?: number;
  /** Набрано сегодня. */
  amount?: number;
  done: boolean;
  /** Стрик вместе с сегодняшней отметкой. У «раз в неделю» — в неделях. */
  streak: number;
  best: number;
  /** По каким дням нужна. null — каждый день. */
  weekdays: Schedule;
  /** Во сколько напомнить, «20:00». */
  reminds?: string[];
  /** Сегодня она не нужна: выходной, ещё не началась или срок вышел. Её не отмечают, стрик ждёт. */
  rest: boolean;
  /** Отмечается сама: wake — подъём вовремя, sleep — отбой и подъём вовремя. */
  link: "wake" | "sleep" | null;
  /** Отмечена ли в шесть прошлых дней, от давнего к вчера. */
  past: boolean[];
  /** Пропущенные дни за год: стрик их ждёт (rules/habit-week.ts). */
  skips?: string[];
  /** С какого дня считать: раньше него кольцо дня её не ждёт (sinceOf). */
  since?: string;
  /** Выбранный первый день. null — с дня, когда завели. */
  starts?: string | null;
  /** Последний день. null — без срока. */
  ends?: string | null;
}

export interface ActiveFocus extends FocusTimer {
  id: string;
  taskId: string | null;
  title: string | null;
  distractions: string[];
}

export interface FocusPreset {
  id: string;
  title: string;
  minutes: number;
}

/** Кнопка отбоя или подъёма: можно ли нажать и что уже отмечено. */
export interface SleepMarkState {
  /** Утро, которым кончается эта ночь. */
  day: string;
  state: SleepMark["state"];
  at: string | null;
  opensAt: string;
  closesAt: string;
}

export interface FocusRecord {
  id: string;
  /** Дело, над которым работал, если оно есть в списках. */
  taskId: string | null;
  title: string | null;
  startedAt: string;
  minutes: number;
  /** Внесена вручную: в истории есть, очков не даёт. */
  manual: boolean;
}

export interface Notice {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  sentAt: string;
}

/** Состояние дня, которое сервер отдаёт всем клиентам. */
export interface TodayState {
  serverTime: string;
  timeZone: string;
  dayDate: string;
  closesAt: string;
  mode: DayMode;
  grace: { target: GraceTarget | null; left: number };
  emergency: {
    left: number;
    grantsMinutes: number;
    costStreak: number;
    costBankMinutes: number;
  };
  weekendBankMinutes: number;
  habits: TodayHabit[];
  gate: Gate;
  /** Сколько минут игры даёт одно очко. */
  minutesPerPoint: number;
  points: Points;
  focus: {
    active: ActiveFocus | null;
    pomodoros: number;
    presets: FocusPreset[];
    records: FocusRecord[];
  };
  /** Названия недавних игр, последняя первой. */
  recentGames: string[];
  /** Избранные игры: на полке первыми. */
  favoriteGames: string[];
  prefs: Prefs;
  sleep: {
    status: SleepStatus;
    bedtimeAt: string | null;
    wakeAt: string | null;
    /** Лёг под утро и ещё спит: подъём позже графика, тот же, что на экране сна. null — по графику. */
    restUntil: string | null;
    durationMinutes: number | null;
    goalMinutes: number;
  };
  nextSleep: {
    kind: SleepKind;
    opensAt: string;
    closesAt: string;
    isOpen: boolean;
  };
  sleepMarks: Record<SleepKind, SleepMarkState>;
  /** Дела на сегодня, открытые на будущее и без даты, а ещё недавно сделанные подзадачи. */
  tasks: TodayTask[];
  lists: TaskList[];
  folders: ListFolder[];
  sidebar: Sidebar;
  session: { id: string; startedAt: string; endsAt: string; plannedMinutes: number } | null;
  /** Сессия, время которой вышло только что: по ней звучит сигнал. */
  expiredSession: { id: string; endedAt: string } | null;
  /** Недавние уведомления по расписанию, чтобы показать их и внутри приложения. */
  notices: Notice[];
}

/** Дело в истории: выполненное или в корзине. */
export interface HistoryTask {
  id: string;
  title: string;
  /** День, под которым дело стоит в списке. */
  day: string;
  note: string | null;
  difficulty: Difficulty;
  done: boolean;
  listId: string | null;
  parentId: string | null;
  archivedAt: string | null;
}

/** История дел порцией. more — есть ли ещё. */
export interface HistoryPage {
  tasks: HistoryTask[];
  more: boolean;
}

/** Записи фокуса порцией: по дням, последние сверху. more — есть ли старше. */
export interface FocusPage {
  days: { day: string; records: FocusRecord[] }[];
  more: boolean;
}

/** Фокус за прошлые дни: итоги за всё время и первая порция записей. */
export interface FocusHistory extends FocusPage {
  minutes: number;
  pomodoros: number;
}

export interface GameEntry {
  id: string;
  day: string;
  name: string;
  startedAt: string;
  minutes: number;
  /** Записано вручную. */
  manual: boolean;
}

/** Сыгранное порцией, последние сверху. more — есть ли старше. */
export interface GamesPage {
  sessions: GameEntry[];
  more: boolean;
}

export interface GamesHistory extends GamesPage {
  /** Сыграно за всё время вместе с сегодняшним днём. */
  minutes: number;
  /** Сыграно сегодня: считает сервер, в порции могут попасть не все сегодняшние игры. */
  playedToday: number;
  /** Сколько закрытых дней набрали цель и сколько идёт подряд. */
  goodDays: number;
  streak: number;
  recent: { day: string; good: boolean; rest: boolean }[];
}
