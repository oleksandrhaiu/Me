import { readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { deleteTask, updateTask } from "@/lib/today/tasks";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function taskId(params: Promise<{ id: string }>): Promise<string> {
  const { id } = await params;
  if (!UUID.test(id)) throw new RuleError("Задача не найдена", 404);
  return id;
}

export async function PATCH(request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (userId) => {
    const id = await taskId(params);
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
  return respondWithToday(async (userId) => deleteTask(userId, await taskId(params)));
}
