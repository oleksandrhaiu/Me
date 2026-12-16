import { redirect } from "next/navigation";
import { Calendar } from "@/components/progress/calendar";
import { GameTime } from "@/components/progress/game-time";
import { HabitCatalog } from "@/components/progress/habit-catalog";
import { Screen } from "@/components/shell/app-shell";
import { shiftMonth, weeklyMinutes } from "@/lib/rules/progress";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

const WEEKS = 6;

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
  const [daysResult, banksResult] = await Promise.all([
    db
      .from("days")
      .select("day_date, mode, sleep_status, slots_total, slots_done")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .gte("day_date", `${month}-01`)
      .lt("day_date", `${shiftMonth(month, 1)}-01`),
    db
      .from("game_bank")
      .select("day_date, used_minutes")
      .eq("user_id", userId)
      .gte("day_date", weeksFrom),
  ]);

  return (
    <Screen title="Привычки и прогресс">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Calendar month={month} today={dayDate} days={unwrap(daysResult) ?? []} />
          <GameTime weeks={weeklyMinutes(unwrap(banksResult) ?? [], dayDate, WEEKS)} />
        </div>
        <HabitCatalog />
      </div>
    </Screen>
  );
}
