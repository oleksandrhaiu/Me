import { readId, readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { reviewSession } from "@/lib/today/session";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { id, stoppedInTime } = await readJson(request);
    if (typeof stoppedInTime !== "boolean") {
      throw new RuleError("Неверный запрос", 400);
    }
    const sessionId = await readId(Promise.resolve({ id: String(id) }));
    await reviewSession(context, sessionId, stoppedInTime);
  });
}
