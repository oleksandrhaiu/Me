import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { addTask } from "@/lib/today/tasks";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const title = readText(body.title, 200);
    if (!title) throw new RuleError("Напиши название задачи", 400);
    await addTask(context, title, body.isImportant === true, readNewId(body.id));
  });
}
