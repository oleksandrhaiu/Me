import { t } from "@/lib/i18n";
import { readId, readJson, readOfflineStamp, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { checkHabit } from "@/lib/today/habits";

export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/check">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    const { done } = body;
    if (typeof done !== "boolean") throw new RuleError(t("Неверный запрос"), 400);
    await checkHabit(context, id, done, readOfflineStamp(body));
  });
}
