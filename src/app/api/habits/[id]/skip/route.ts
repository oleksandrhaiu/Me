import { readId, readJson, respondWithToday } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { skipHabit } from "@/lib/today/habits";

/** Пропустить сегодняшний день, { skipped: false } — передумал. */
export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/skip">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const { skipped } = await readJson(request);
    if (typeof skipped !== "boolean") throw new RuleError(t("Неверный запрос"), 400);
    await skipHabit(context, id, skipped);
  });
}
