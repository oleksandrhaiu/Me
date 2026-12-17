import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { getGamesHistory } from "@/lib/today/history";

export async function GET() {
  return respond(async () => getGamesHistory(await loadContext(await requireUserId())));
}
