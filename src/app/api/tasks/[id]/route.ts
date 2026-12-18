import { t } from "@/lib/i18n";
import {
  readId,
  readJson,
  readLink,
  readOfflineStamp,
  readText,
  respondWithToday,
} from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { MAX_NOTE } from "@/lib/rules/note";
import { isDifficulty, isFelt } from "@/lib/rules/points";
import { isRemind, isRepeat, readTime } from "@/lib/rules/repeat";
import { isPriority, readTags, readTaskDay } from "@/lib/rules/tasks";
import { deleteTask, updateTask } from "@/lib/today/tasks";

/** Пропущенное поле остаётся прежним, неверное отклоняет запрос. */
function optional<T>(value: unknown, isValid: (value: unknown) => value is T): T | undefined {
  if (value === undefined || isValid(value)) return value;
  throw new RuleError(t("Неверный запрос"), 400);
}

const isBoolean = (value: unknown) => typeof value === "boolean";

export async function PATCH(request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const body = await readJson(request);
    const text = (value: unknown, maxLength: number) =>
      value === undefined ? undefined : readText(value, maxLength);
    const title = text(body.title, 200);
    if (title === "") throw new RuleError(t("Напиши название задачи"), 422);

    await updateTask(context, id, {
      ...readOfflineStamp(body),
      title,
      done: optional(body.done, isBoolean),
      note: text(body.note, MAX_NOTE),
      plan: text(body.plan, 300),
      keepReason: text(body.keepReason, 500),
      felt: optional(body.felt, isFelt),
      difficulty: optional(body.difficulty, isDifficulty),
      priority: optional(body.priority, isPriority),
      day: body.day === undefined ? undefined : readTaskDay(body.day, context.dayDate),
      time: body.time === undefined ? undefined : readTime(body.time),
      remind: body.remind === null ? null : optional(body.remind, isRemind),
      repeat: body.repeat === null ? null : optional(body.repeat, isRepeat),
      pinned: optional(body.pinned, isBoolean),
      tags: body.tags === undefined ? undefined : readTags(body.tags),
      listId: readLink(body.listId),
      parentId: readLink(body.parentId),
    });
  });
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respondWithToday(async (context) => deleteTask(context, await readId(params)));
}
