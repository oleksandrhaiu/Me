import { readId, readJson, respondWithToday } from "@/lib/api";
import { t } from "@/lib/i18n";
import { readDay } from "@/lib/progress/day";
import { RuleError } from "@/lib/rules/error";
import { markHabitDay } from "@/lib/today/habits";

/** Отметка за любой прошедший день: { day, done }. */
export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/days">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const { day, done } = await readJson(request);
    if (typeof done !== "boolean") throw new RuleError(t("Неверный запрос"), 400);
    await markHabitDay(context, id, readDay(day, context.dayDate), done);
  });
}
