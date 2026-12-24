import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { ProgressScreen } from "@/components/progress/progress-screen";
import { MeHead } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import type { Difficulty } from "@/lib/rules/points";
import { byWeeks, shiftMonth, weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import { reviewWeek } from "@/lib/rules/week";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

const WEEKS = 6;

export const generateMetadata = pageTitle("Прогресс");

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db, dayDate } = await loadContext(userId);
  const { month: asked, day: askedDay } = await searchParams;
  // День можно открыть ссылкой, например из «Двух недель» на экране игр.
  const day =
    typeof askedDay === "string" && /^20\d\d-\d\d-\d\d$/.test(askedDay) && askedDay <= dayDate
      ? askedDay
      : null;
  const requested = day ? day.slice(0, 7) : asked;
  const currentMonth = dayDate.slice(0, 7);
  const month =
    typeof requested === "string" &&
    /^20\d\d-(0[1-9]|1[0-2])$/.test(requested) &&
    requested <= currentMonth
      ? requested
      : currentMonth;

  const weeksFrom = addDays(weekStart(dayDate), -7 * (WEEKS - 1));
  const twoWeeksAgo = addDays(weekStart(dayDate), -7);
  const [daysResult, banksResult, focusResult, gamesResult, tasksResult] = await Promise.all([
    db
      .from("days")
      .select("day_date, mode, sleep_status, points")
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
      .gte("day_date", weeksFrom),
    db
      .from("game_sessions")
      .select("started_at, ended_at, game, game_bank!inner(day_date)")
      .eq("user_id", userId)
      .not("ended_at", "is", null)
      .gte("game_bank.day_date", twoWeeksAgo),
    db
      .from("focus_tasks")
      .select("day_date, difficulty, felt")
      .eq("user_id", userId)
      .not("felt", "is", null)
      .gte("day_date", twoWeeksAgo),
  ]);

  const focus = (unwrap(focusResult) ?? []).map((row) => ({
    day: row.day_date,
    seconds: row.active_seconds,
  }));
  const week = reviewWeek(
    {
      focus,
      games: (unwrap(gamesResult) ?? []).map((row) => ({
        day: row.game_bank.day_date,
        minutes: Math.ceil((Date.parse(row.ended_at!) - Date.parse(row.started_at)) / 60_000),
        game: row.game,
      })),
      tasks: (unwrap(tasksResult) ?? []).map((row) => ({
        day: row.day_date!,
        difficulty: row.difficulty as Difficulty,
        felt: row.felt as Difficulty | null,
      })),
    },
    dayDate,
  );
  const games = (unwrap(banksResult) ?? []).map((row) => ({
    day: row.day_date,
    minutes: row.used_minutes,
  }));

  return (
    <Screen title={t("Прогресс")} head={<MeHead title={t("Прогресс")} />}>
      <ProgressScreen
        month={month}
        day={day}
        days={unwrap(daysResult) ?? []}
        week={week}
        weeks={byWeeks(focus, games, dayDate, WEEKS)}
      />
    </Screen>
  );
}
