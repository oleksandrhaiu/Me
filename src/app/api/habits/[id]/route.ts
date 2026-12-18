import { readId, readJson, readText, respond, respondWithToday, requireUserId } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";
import { readWeekdays } from "@/lib/rules/habit-days";
import {
  archiveHabit,
  deleteHabit,
  loadHabit,
  renameHabit,
  resetHabit,
  restoreHabit,
  setHabitDays,
  readHabitLink,
  setHabitLink,
} from "@/lib/today/habits";

type Context = RouteContext<"/api/habits/[id]">;

/** Карточка привычки: дни отметок и рекорд. */
export async function GET(_request: Request, { params }: Context) {
  return respond(async () =>
    loadHabit(await loadContext(await requireUserId()), await readId(params)),
  );
}

/**
 * { name } переименовывает, { weekdays } меняет дни недели, { reset: true } начинает заново,
 * { active: false } убирает в архив, { active: true } возвращает из него.
 */
export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    if (body.name !== undefined) {
      const name = readText(body.name, 60);
      if (!name) throw new RuleError(t("Напиши название привычки"), 400);
      await renameHabit(context, id, name);
    } else if (body.link !== undefined) {
      const link = readHabitLink(body.link);
      if (link === undefined) throw new RuleError(t("Неверный запрос"), 400);
      await setHabitLink(context, id, link);
    } else if (body.weekdays !== undefined) {
      const weekdays = readWeekdays(body.weekdays);
      if (weekdays === undefined) throw new RuleError(t("Выбери хотя бы один день"), 400);
      await setHabitDays(context, id, weekdays);
    } else if (body.active === false) {
      await archiveHabit(context, id);
    } else if (body.reset === true) {
      await resetHabit(context, id);
    } else if (body.active === true) {
      await restoreHabit(context, id);
    } else {
      throw new RuleError(t("Неверный запрос"), 400);
    }
  });
}

/** Удаляет привычку насовсем. */
export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteHabit(context, await readId(params)));
}
