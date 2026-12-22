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
import { zonedClock } from "@/lib/rules/time";
import { saveSchedule } from "@/lib/today/sleep";

/** Тест пройден: график считает сервер по ответам. */
export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const answers = parseAnswers((await readJson(request)).answers);
    const closeTime = zonedClock(context.closesAt, context.timeZone).slice(0, 5);
    const { schedule, target } = buildPlan(answers, closeTime);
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
    const closeTime = zonedClock(context.closesAt, context.timeZone).slice(0, 5);
    const moved = realign(readSchedule(context.settings), plan.target, late as number, closeTime);
    await saveSchedule(context, moved.schedule, { ...plan, target: moved.target });
  });
}
