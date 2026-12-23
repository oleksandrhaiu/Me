import { readId, readJson, respond, respondWithToday, requireUserId } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";
import { readHabit } from "@/lib/api-habits";
import {
  archiveHabit,
  deleteHabit,
  loadHabit,
  resetHabit,
  restoreHabit,
  updateHabit,
} from "@/lib/today/habits";

type Context = RouteContext<"/api/habits/[id]">;

/** Карточка привычки: дни отметок и рекорд. */
export async function GET(_request: Request, { params }: Context) {
  return respond(async () =>
    loadHabit(await loadContext(await requireUserId()), await readId(params)),
  );
}

/**
 * { name, emoji, color, part, goal, unit, step, weekdays, link, remind, starts, ends } меняет то, что пришло, { reset: true } начинает заново,
 * { active: false } убирает в архив, { active: true } возвращает из него.
 */
export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    const patch = readHabit(body);
    if (Object.keys(patch).length > 0) {
      await updateHabit(context, id, patch);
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
