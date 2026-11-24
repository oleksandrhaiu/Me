import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isLocked, type GraceTarget } from "@/lib/rules/gate";
import { loadContext, unwrap } from "./context";
import { getTodayState } from "./state";

export async function setSickDay(userId: string, on: boolean) {
  const { db, dayDate } = await loadContext(userId);
  unwrap(
    await db
      .from("days")
      .upsert(
        { user_id: userId, day_date: dayDate, mode: on ? "sick" : "normal" },
        { onConflict: "user_id,day_date" },
      ),
  );
}

export async function spendGraceDay(userId: string, target: GraceTarget) {
  const { grace, mode, dayDate } = await getTodayState(userId);
  if (mode === "sick") throw new RuleError("На больничном щадящий день не нужен");
  if (grace.target) throw new RuleError("Сегодня щадящий день уже потрачен");
  if (grace.left === 0) throw new RuleError("Щадящие дни в этом месяце закончились");

  const { db } = await loadContext(userId);
  unwrap(
    await db.from("grace_days").upsert(
      {
        user_id: userId,
        day_date: dayDate,
        month: `${dayDate.slice(0, 7)}-01`,
        used_for: target,
      },
      { onConflict: "user_id,day_date", ignoreDuplicates: true },
    ),
  );
}

export async function emergencyUnlock(userId: string, reason: string) {
  const { gate } = await getTodayState(userId);
  if (!isLocked(gate.status)) throw new RuleError("Шлюз и так открыт");

  const { db, dayDate, settings, now } = await loadContext(userId);
  const unlocked = unwrap(
    await db.rpc("emergency_unlock", {
      p_user_id: userId,
      p_day_date: dayDate,
      p_reason: reason,
      p_granted_minutes: settings.emergency_limit_minutes,
      p_monthly_limit: settings.emergency_monthly_limit,
      p_bank_cost_percent: settings.emergency_bank_cost_percent,
      p_resets_streak: settings.emergency_resets_streak,
      p_now: now.toISOString(),
    }),
  );
  if (!unlocked) throw new RuleError("Экстренные разблокировки в этом месяце закончились");
}
