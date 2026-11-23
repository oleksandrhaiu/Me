import { readId, respondWithToday } from "@/lib/api";
import { archiveHabit } from "@/lib/today/habits";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/habits/[id]">) {
  return respondWithToday(async (userId) => archiveHabit(userId, await readId(params)));
}
