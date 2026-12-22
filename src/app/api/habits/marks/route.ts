import { requireUserId, respond } from "@/lib/api";
import { readDay } from "@/lib/progress/day";
import { addDays } from "@/lib/rules/time";
import { loadContext } from "@/lib/today/context";
import { loadMarks } from "@/lib/today/habits";

/** Больше месяца за раз экрану не нужно. */
const MAX_DAYS = 31;

/** Отметки с ?from= до ?to=: неделя или месяц. */
export async function GET(request: Request) {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    const params = new URL(request.url).searchParams;
    const to = readDay(params.get("to"), context.dayDate);
    const from = readDay(params.get("from"), context.dayDate);
    const first = addDays(to, 1 - MAX_DAYS);
    return loadMarks(context, from < first ? first : from, to);
  });
}
