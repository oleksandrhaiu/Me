import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Calendar } from "@/components/progress/calendar";
import { GameTime } from "@/components/progress/game-time";
import { HabitCatalog } from "@/components/progress/habit-catalog";
import { Screen } from "@/components/shell/screen";
import { WeekReview } from "@/components/progress/week-review";
import type { Difficulty } from "@/lib/rules/points";
import { shiftMonth, weekStart, weeklyMinutes } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import { reviewWeek } from "@/lib/rules/week";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

const WEEKS = 6;

export const metadata: Metadata = { title: "Прогресс" };

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db, dayDate } = await loadContext(userId);
  const { month: requested } = await searchParams;
  const currentMonth = dayDate.slice(0, 7);
  const month =
    typeof requested === "string" &&
    /^20\d\d-(0[1-9]|1[0-2])$/.test(requested) &&
    requested < currentMonth
      ? requested
      : currentMonth;

  // Раньше самой старой недели данные не нужны, weeklyMinutes отбросит лишнее.
  const weeksFrom = `${shiftMonth(currentMonth, -2)}-01`;
  const twoWeeksAgo = addDays(weekStart(dayDate), -7);
  const [daysResult, banksResult, focusResult, gamesResult, urgesResult, tasksResult] = await Promise.all([
    db
      .from("days")
      .select("day_date, mode, sleep_status, slots_done")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .gte("day_date", `${month}-01`)
      .lt("day_date", `${shiftMonth(month, 1)}-01`),
    db
      .from("game_bank")
      .select("day_date, used_minutes")
      .eq("user_id", userId)
      .gte("day_date", weeksFrom),
    db
      .from("focus_sessions")
      .select("day_date, active_seconds")
      .eq("user_id", userId)
      .not("ended_at", "is", null)
      .gte("day_date", twoWeeksAgo),
    db
      .from("game_sessions")
      .select("started_at, ended_at, game, motive, stopped_in_time, game_bank!inner(day_date)")
      .eq("user_id", userId)
      .not("ended_at", "is", null)
      .gte("game_bank.day_date", twoWeeksAgo),
    db.from("urges").select("day_date, resisted").eq("user_id", userId).gte("day_date", twoWeeksAgo),
    db
      .from("focus_tasks")
      .select("day_date, difficulty, felt")
      .eq("user_id", userId)
      .not("felt", "is", null)
      .gte("day_date", twoWeeksAgo),
  ]);

  const week = reviewWeek(
    {
      focus: (unwrap(focusResult) ?? []).map((row) => ({
        day: row.day_date,
        seconds: row.active_seconds,
      })),
      games: (unwrap(gamesResult) ?? []).map((row) => ({
        day: row.game_bank.day_date,
        minutes: Math.ceil((Date.parse(row.ended_at!) - Date.parse(row.started_at)) / 60_000),
        game: row.game,
        motive: row.motive,
        stoppedInTime: row.stopped_in_time,
      })),
      urges: (unwrap(urgesResult) ?? []).map((row) => ({
        day: row.day_date,
        resisted: row.resisted,
      })),
      tasks: (unwrap(tasksResult) ?? []).map((row) => ({
        day: row.day_date!,
        difficulty: row.difficulty as Difficulty,
        felt: row.felt as Difficulty | null,
      })),
    },
    dayDate,
  );

  return (
    <Screen title="Привычки и прогресс">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Calendar month={month} today={dayDate} days={unwrap(daysResult) ?? []} />
          <GameTime weeks={weeklyMinutes(unwrap(banksResult) ?? [], dayDate, WEEKS)} />
        </div>
        <div className="flex flex-col gap-6">
          <WeekReview week={week} />
          <HabitCatalog />
        </div>
      </div>
    </Screen>
  );
}
