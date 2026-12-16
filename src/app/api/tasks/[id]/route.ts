import { readId, readJson, readOfflineStamp, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { isDifficulty } from "@/lib/rules/points";
import { deleteTask, updateTask } from "@/lib/today/tasks";

export async function PATCH(request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    const { done, note, keepReason, felt } = body;
    if (
      (done !== undefined && typeof done !== "boolean") ||
      (felt !== undefined && !isDifficulty(felt))
    ) {
      throw new RuleError("Неверный запрос", 400);
    }
    await updateTask(context, id, {
      ...readOfflineStamp(body),
      done,
      felt,
      note: note === undefined ? undefined : readText(note, 2000),
      keepReason: keepReason === undefined ? undefined : readText(keepReason, 500),
    });
  });
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (context) => deleteTask(context, await readId(params)));
}
