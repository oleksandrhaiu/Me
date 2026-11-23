import { readId, readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { deleteTask, updateTask } from "@/lib/today/tasks";

export async function PATCH(request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (userId) => {
    const id = await readId(params);
    const { done, note, keepReason } = await readJson(request);
    if (done !== undefined && typeof done !== "boolean") {
      throw new RuleError("Неверный запрос", 400);
    }
    await updateTask(userId, id, {
      done,
      note: note === undefined ? undefined : readText(note, 2000),
      keepReason: keepReason === undefined ? undefined : readText(keepReason, 500),
    });
  });
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (userId) => deleteTask(userId, await readId(params)));
}
