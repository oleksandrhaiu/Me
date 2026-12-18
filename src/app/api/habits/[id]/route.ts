import { readId, readJson, readText, respond, respondWithToday, requireUserId } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";
import { archiveHabit, loadHabit, renameHabit, resetHabit, restoreHabit } from "@/lib/today/habits";

type Context = RouteContext<"/api/habits/[id]">;

/** Карточка привычки: дни отметок и рекорд. */
export async function GET(_request: Request, { params }: Context) {
  return respond(async () =>
    loadHabit(await loadContext(await requireUserId()), await readId(params)),
  );
}

/** { name } переименовывает, { reset: true } начинает заново, { active: true } возвращает из архива. */
export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    if (body.name !== undefined) {
      const name = readText(body.name, 60);
      if (!name) throw new RuleError(t("Напиши название привычки"), 400);
      await renameHabit(context, id, name);
    } else if (body.reset === true) {
      await resetHabit(context, id);
    } else if (body.active === true) {
      await restoreHabit(context, id);
    } else {
      throw new RuleError(t("Неверный запрос"), 400);
    }
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => archiveHabit(context, await readId(params)));
}
