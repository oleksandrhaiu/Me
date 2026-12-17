import { requireUserId, respond } from "@/lib/api";
import { getDay, readDay } from "@/lib/progress/day";
import { loadContext } from "@/lib/today/context";

export async function GET(_request: Request, { params }: RouteContext<"/api/day/[date]">) {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    return getDay(context, readDay((await params).date, context.dayDate));
  });
}
