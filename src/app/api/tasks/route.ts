import { t } from "@/lib/i18n";
import { readJson, readLink, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { MAX_NOTE } from "@/lib/rules/note";
import { isDifficulty } from "@/lib/rules/points";
import { isRemind, isRepeat, readTime } from "@/lib/rules/repeat";
import { isPriority, readTags, readTaskDay } from "@/lib/rules/tasks";
import { addTask } from "@/lib/today/tasks";

function orFail<T>(value: unknown, isValid: (value: unknown) => value is T): T {
  if (isValid(value)) return value;
  throw new RuleError(t("Неверный запрос"), 400);
}

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const { id, difficulty, priority, day, note, plan, tags } = body;
    const title = readText(body.title, 200);
    if (!title) throw new RuleError(t("Напиши название задачи"), 400);
    if (!isDifficulty(difficulty) || !isPriority(priority)) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    await addTask(context, {
      id: readNewId(id),
      title,
      difficulty,
      priority,
      day: readTaskDay(day, context.dayDate),
      note: note == null ? undefined : readText(note, MAX_NOTE) || undefined,
      plan: plan == null ? undefined : readText(plan, 300) || undefined,
      tags: tags === undefined ? undefined : readTags(tags),
      listId: readLink(body.listId),
      parentId: readLink(body.parentId),
      time: body.time == null ? null : readTime(body.time),
      remind: body.remind == null ? null : orFail(body.remind, isRemind),
      repeat: body.repeat == null ? null : orFail(body.repeat, isRepeat),
    });
  });
}
