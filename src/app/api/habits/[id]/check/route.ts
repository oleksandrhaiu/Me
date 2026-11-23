import { readId, readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { checkHabit } from "@/lib/today/habits";

export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/check">) {
  return respondWithToday(async (userId) => {
    const id = await readId(params);
    const { done } = await readJson(request);
    if (typeof done !== "boolean") throw new RuleError("Неверный запрос", 400);
    await checkHabit(userId, id, done);
  });
}
