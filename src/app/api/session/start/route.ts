import { t } from "@/lib/i18n";
import { readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isScore } from "@/lib/rules/play";
import { startSession } from "@/lib/today/session";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { game: name, minutes } = await readJson(request);
    const game = readText(name, 60);
    if (!game) throw new RuleError(t("Выбери игру"), 422);
    if (!isScore(minutes, 1, 1440)) throw new RuleError(t("Укажи время, например 1 ч 30 мин"), 422);
    await startSession(context, { game, minutes });
  });
}
