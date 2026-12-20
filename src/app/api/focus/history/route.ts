import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { getFocusHistory, getFocusPage } from "@/lib/today/history";

/** Итоги и первая порция записей, а с ?before= — следующая порция, старше этого времени. */
export async function GET(request: Request) {
  const before = new URL(request.url).searchParams.get("before");
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    if (before === null) return getFocusHistory(context);
    if (Number.isNaN(Date.parse(before))) return getFocusPage(context);
    return getFocusPage(context, before);
  });
}
