import { t } from "@/lib/i18n";
import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { readWeekdays } from "@/lib/rules/habit-days";
import { addHabit, readHabitLink } from "@/lib/today/habits";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const name = readText(body.name, 60);
    if (!name) throw new RuleError(t("Напиши название привычки"), 400);
    const weekdays = body.weekdays === undefined ? null : readWeekdays(body.weekdays);
    if (weekdays === undefined) throw new RuleError(t("Выбери хотя бы один день"), 400);
    const link = body.link === undefined ? null : readHabitLink(body.link);
    if (link === undefined) throw new RuleError(t("Неверный запрос"), 400);
    await addHabit(context, name, weekdays, readNewId(body.id), link);
  });
}
