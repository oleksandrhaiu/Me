import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isLocked, type GraceTarget } from "@/lib/rules/gate";
import { unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";

export async function setSickDay({ db, userId, dayDate }: TodayContext, on: boolean) {
  unwrap(
    await db
      .from("days")
      .upsert(
        { user_id: userId, day_date: dayDate, mode: on ? "sick" : "normal" },
        { onConflict: "user_id,day_date" },
      ),
  );
}

export async function spendGraceDay(context: TodayContext, target: GraceTarget) {
  const { db, userId, dayDate } = context;
  const { grace, mode } = await getTodayState(context);
  if (mode === "sick") throw new RuleError(t("Пока болеешь, поблажка не нужна"));
  if (grace.target) throw new RuleError(t("Сегодня поблажка уже использована"));
  if (grace.left === 0) throw new RuleError(t("Поблажки в этом месяце закончились"));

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

export async function emergencyUnlock(context: TodayContext, reason: string) {
  const { gate } = await getTodayState(context);
  if (!isLocked(gate.status)) throw new RuleError(t("Игры и так открыты"));

  const { db, userId, dayDate, settings, now } = context;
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
  if (!unlocked) throw new RuleError(t("В этом месяце открыть раньше уже нельзя"));
}
