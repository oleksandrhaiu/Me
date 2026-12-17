import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { getFocusHistory } from "@/lib/today/history";

export async function GET() {
  return respond(async () => getFocusHistory(await loadContext(await requireUserId())));
}
