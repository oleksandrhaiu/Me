import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isDifficulty } from "@/lib/rules/points";
import { isPriority, readTaskDay } from "@/lib/rules/tasks";
import { addTask } from "@/lib/today/tasks";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { id, title: text, difficulty, priority, day } = await readJson(request);
    const title = readText(text, 200);
    if (!title) throw new RuleError("Напиши название задачи", 400);
    if (!isDifficulty(difficulty) || !isPriority(priority)) {
      throw new RuleError("Неверный запрос", 400);
    }
    await addTask(context, {
      id: readNewId(id),
      title,
      difficulty,
      priority,
      day: readTaskDay(day, context.dayDate),
    });
  });
}
