import { t } from "@/lib/i18n";
import { readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { readSchedule } from "@/lib/rules/schedule";
import {
  buildPlan,
  MAX_REALIGN,
  parseAnswers,
  readPlan,
  realign,
  STEP,
} from "@/lib/rules/sleep-plan";
import { saveSchedule } from "@/lib/today/sleep";

/** Тест пройден: график считает сервер по ответам. */
export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const answers = parseAnswers((await readJson(request)).answers);
    const { schedule, target } = buildPlan(answers);
    await saveSchedule(context, schedule, { answers, target });
  });
}

/** Режим уехал на late минут: график встаёт туда, где человек сейчас, и шагами идёт обратно. */
export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { late } = await readJson(request);
    if (!Number.isInteger(late) || (late as number) < STEP || (late as number) > MAX_REALIGN) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    const plan = readPlan(context.settings.sleep_plan);
    const moved = realign(readSchedule(context.settings), plan.target, late as number);
    await saveSchedule(context, moved.schedule, { ...plan, target: moved.target });
  });
}
