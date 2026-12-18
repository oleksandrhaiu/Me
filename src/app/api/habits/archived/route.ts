import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { listArchivedHabits } from "@/lib/today/habits";

export async function GET() {
  return respond(async () => listArchivedHabits(await loadContext(await requireUserId())));
}
