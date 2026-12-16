import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isDifficulty } from "@/lib/rules/points";
import { addTask } from "@/lib/today/tasks";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const title = readText(body.title, 200);
    if (!title) throw new RuleError("Напиши название задачи", 400);
    if (!isDifficulty(body.difficulty)) throw new RuleError("Выбери сложность", 400);
    await addTask(context, {
      id: readNewId(body.id),
      title,
      difficulty: body.difficulty,
      plan: body.plan === undefined ? null : readText(body.plan, 300) || null,
    });
  });
}
