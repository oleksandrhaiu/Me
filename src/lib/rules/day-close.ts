import { earnedMinutes, evaluateGate, type GateInput } from "./gate";
import { DAY_GOAL_POINTS } from "./points";
import { weekResult, type Week } from "./habit-week";
import { addDays } from "./time";

export interface Streak {
  kind: "sleep" | "slots" | "habit";
  habit_id: string | null;
  current: number;
  best: number;
  last_day: string | null;
}

export interface WeekendBank {
  minutes: number;
  /** День (понедельник), в который неиспользованный банк обнуляется. */
  resetDay: string | null;
}

export interface DayCloseInput {
  dayDate: string;
  gate: Omit<GateInput, "inSession" | "weekendBankMinutes">;
  slots: { total: number; done: number };
  /**
   * scheduled: false — у привычки сегодня выходной или пропуск. Без поля — день её. week — у «раз в неделю»:
   * стрик считает неделями.
   */
  habits: {
    id: string;
    bonusEligible: boolean;
    done: boolean;
    scheduled?: boolean;
    week?: Week;
  }[];
  streaks: Streak[];
  bank: WeekendBank;
  habitBonusMinutes: number;
}

/** Заработанное сверх дневного лимита не сгорает: столько минут уходит в банк выходного. */
const MAX_SURPLUS_MINUTES = 30;

type Result = "done" | "missed" | "frozen";

/** Первый понедельник не раньше чем через неделю после указанного дня. */
function resetDayAfter(dayDate: string): string {
  let day = addDays(dayDate, 7);
  while (new Date(`${day}T00:00:00Z`).getUTCDay() !== 1) day = addDays(day, 1);
  return day;
}

function advance(
  streaks: Streak[],
  kind: Streak["kind"],
  habitId: string | null,
  result: Result,
  dayDate: string,
): Streak {
  const streak = streaks.find((item) => item.kind === kind && item.habit_id === habitId) ?? {
    kind,
    habit_id: habitId,
    current: 0,
    best: 0,
    last_day: null,
  };
  if (result === "frozen") return streak;
  if (result === "missed") return { ...streak, current: 0 };
  const current = streak.current + 1;
  return { ...streak, current, best: Math.max(streak.best, current), last_day: dayDate };
}

function closeBank({ dayDate, gate, habits, bank, habitBonusMinutes }: DayCloseInput): WeekendBank {
  const nextDay = addDays(dayDate, 1);
  let { minutes, resetDay } = bank;

  // Банк тратится последним, после основного лимита выходного дня.
  const bankWasOpen = gate.mode === "weekend" && (gate.sleep === "ok" || gate.grace === "sleep");
  const { minutes_per_point: rate, weekday_limit_minutes, weekend_limit_minutes } = gate.settings;
  const earned = earnedMinutes(gate.points, gate.grace, rate, weekend_limit_minutes);
  const spent = bankWasOpen ? Math.min(minutes, Math.max(0, gate.usedMinutes - earned)) : 0;
  if (spent > 0) {
    minutes -= spent;
    resetDay = resetDayAfter(nextDay);
  }
  if (resetDay !== null && nextDay >= resetDay) minutes = 0;

  const add = (bonus: number) => {
    if (bonus <= 0) return;
    if (minutes === 0) resetDay = resetDayAfter(nextDay);
    minutes += bonus;
  };
  if (gate.mode === "normal" && gate.sleep === "ok") {
    add(Math.min(MAX_SURPLUS_MINUTES, gate.points.total * rate - weekday_limit_minutes));
  }
  const eligible = habits.filter((habit) => habit.bonusEligible && habit.scheduled !== false);
  if (eligible.length > 0 && eligible.every((habit) => habit.done)) {
    add(habitBonusMinutes);
  }
  return { minutes, resetDay: minutes > 0 ? resetDay : null };
}

/** Итог дня: статусы, стрики и банк выходного дня. */
export function closeDay(input: DayCloseInput) {
  const { dayDate, gate, slots, habits, streaks, bank } = input;
  const { mode, grace, sleep } = gate;

  const judge = (done: boolean, forgiven: boolean): Result => {
    // На больничном все стрики заморожены.
    if (mode === "sick") return "frozen";
    if (done) return "done";
    return forgiven ? "frozen" : "missed";
  };

  return {
    day: {
      mode: mode !== "sick" && grace ? "grace" : mode,
      sleep_status: sleep,
      slots_total: slots.total,
      slots_done: slots.done,
      points: gate.points.total,
      gate_status: evaluateGate({ ...gate, inSession: false, weekendBankMinutes: bank.minutes })
        .status,
    },
    streaks: [
      advance(streaks, "sleep", null, judge(sleep === "ok", grace === "sleep"), dayDate),
      // Выходной без дел и поблажка стрик не рвут, но и не продлевают.
      advance(
        streaks,
        "slots",
        null,
        judge(gate.points.total >= DAY_GOAL_POINTS, mode === "weekend" || grace === "slots"),
        dayDate,
      ),
      // В выходной привычки стрик ждёт.
      ...habits.map((habit) =>
        advance(
          streaks,
          "habit",
          habit.id,
          habit.week
            ? weekResult(habit.week, habit.done, dayDate)
            : judge(habit.done, grace === "habit" || habit.scheduled === false),
          dayDate,
        ),
      ),
    ],
    bank: closeBank(input),
  };
}
