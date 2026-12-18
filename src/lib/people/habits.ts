import "server-only";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap, type TodayContext } from "@/lib/today/context";
import type { HabitInvite, Partner, Together } from "./types";

/**
 * Совместные привычки. Чужие строки отдают только функции базы: они проверяют дружбу
 * и блокировку. Очки у каждого свои, от друзей они не зависят.
 */
export async function loadTogether({ userId, dayDate }: TodayContext): Promise<Together> {
  const db = createAdminClient();
  const [partners, invites, mine, sent] = await Promise.all([
    db.rpc("habit_partners", { p_viewer: userId, p_day: dayDate }),
    db.rpc("habit_invites_of", { p_viewer: userId }),
    db
      .from("habits")
      .select("id")
      .eq("user_id", userId)
      .eq("active", true)
      .not("circle_id", "is", null),
    db.from("habit_invites").select("habit_id, user_id").eq("from_id", userId),
  ]);
  const byHabit: Record<string, Partner[]> = {};
  for (const { habit_id, ...partner } of unwrap(partners) ?? []) {
    (byHabit[habit_id] ??= []).push(partner);
  }
  const waiting: Record<string, string[]> = {};
  for (const { habit_id, user_id } of unwrap(sent) ?? []) (waiting[habit_id] ??= []).push(user_id);
  return {
    partners: byHabit,
    shared: (unwrap(mine) ?? []).map(({ id }) => id),
    waiting,
    invites: (unwrap(invites) ?? []).map(({ habit_id, habit, ...from }): HabitInvite => ({
      habitId: habit_id,
      habit,
      from,
    })),
  };
}

const refusals = (): Record<string, [message: string, status: number]> => ({
  missing: [t("Этого уже нет"), 404],
  full: [t("В одной привычке не больше 8 человек"), 409],
});

function assertDone(status: string | null) {
  const refusal = status && refusals()[status];
  if (refusal) throw new RuleError(...refusal);
}

export async function inviteToHabit({ userId }: TodayContext, habitId: string, friendId: string) {
  assertDone(
    unwrap(
      await createAdminClient().rpc("invite_to_habit", {
        p_user: userId,
        p_habit: habitId,
        p_friend: friendId,
      }),
    ),
  );
}

export async function answerInvite(
  { userId }: TodayContext,
  habitId: string,
  accept: boolean,
  newId?: string,
) {
  assertDone(
    unwrap(
      await createAdminClient().rpc("answer_habit_invite", {
        p_user: userId,
        p_habit: habitId,
        p_accept: accept,
        p_new: newId,
      }),
    ),
  );
}

/** Выйти из совместной: привычка остаётся, но уже только своя. Свои приглашения отменяются. */
export async function leaveTogether({ db, userId }: TodayContext, habitId: string) {
  unwrap(
    await db.from("habits").update({ circle_id: null }).match({ id: habitId, user_id: userId }),
  );
  unwrap(await db.from("habit_invites").delete().match({ habit_id: habitId, from_id: userId }));
}
