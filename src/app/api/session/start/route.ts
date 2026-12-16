import { readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isMotive, isScore } from "@/lib/rules/play";
import { startSession } from "@/lib/today/session";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { game: name, minutes, motive, urge } = await readJson(request);
    const game = readText(name, 60);
    if (!game) throw new RuleError("Выбери игру", 422);
    if (!isScore(minutes, 1, 1440)) throw new RuleError("Укажи время, например 1ч30м", 422);
    if (!isMotive(motive) || !isScore(urge, 0, 10)) throw new RuleError("Неверный запрос", 400);
    await startSession(context, { game, minutes, motive, urge });
  });
}
