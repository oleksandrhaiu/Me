import { t } from "@/lib/i18n";
import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { addHabit } from "@/lib/today/habits";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const name = readText(body.name, 60);
    if (!name) throw new RuleError(t("Напиши название привычки"), 400);
    await addHabit(context, name, readNewId(body.id));
  });
}
