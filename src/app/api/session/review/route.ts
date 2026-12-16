import { readId, readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isScore } from "@/lib/rules/play";
import { reviewSession } from "@/lib/today/session";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { id, mood, stoppedInTime } = await readJson(request);
    if (!isScore(mood, 1, 5) || typeof stoppedInTime !== "boolean") {
      throw new RuleError("Неверный запрос", 400);
    }
    const sessionId = await readId(Promise.resolve({ id: String(id) }));
    await reviewSession(context, sessionId, mood, stoppedInTime);
  });
}
