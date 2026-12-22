import { readJson, respondWithToday } from "@/lib/api";
import { parseSchedule } from "@/lib/rules/schedule";
import { readPlan } from "@/lib/rules/sleep-plan";
import { saveSchedule } from "@/lib/today/sleep";

/** Время поставлено руками: оно и есть цель, шаги к прежней больше не нужны. */
export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const schedule = parseSchedule(await readJson(request));
    await saveSchedule(context, schedule, { ...readPlan(context.settings.sleep_plan), target: null });
  });
}
