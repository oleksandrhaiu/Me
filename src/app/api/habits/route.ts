import { readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { addHabit } from "@/lib/today/habits";

export async function POST(request: Request) {
  return respondWithToday(async (userId) => {
    const name = readText((await readJson(request)).name, 60);
    if (!name) throw new RuleError("Напиши название привычки", 400);
    await addHabit(userId, name);
  });
}
