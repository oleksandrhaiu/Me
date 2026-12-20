import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { getGamesHistory, getGamesPage } from "@/lib/today/history";

/** Итоги и первая порция сыгранного, а с ?before= — следующая порция, старше этого времени. */
export async function GET(request: Request) {
  const before = new URL(request.url).searchParams.get("before");
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    if (before === null) return getGamesHistory(context);
    return getGamesPage(context, Number.isNaN(Date.parse(before)) ? undefined : before);
  });
}
