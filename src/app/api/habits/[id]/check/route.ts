import { t } from "@/lib/i18n";
import { readId, readJson, readOfflineStamp, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isAmount } from "@/lib/rules/habit-goal";
import { checkHabit } from "@/lib/today/habits";

/** { done } — целиком, { amount } — сколько набрано сегодня у привычки с целью. */
export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/check">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    const { done, amount } = body;
    const mark = isAmount(amount) ? { amount } : typeof done === "boolean" ? { done } : null;
    if (!mark) throw new RuleError(t("Неверный запрос"), 400);
    await checkHabit(context, id, mark, readOfflineStamp(body));
  });
}
