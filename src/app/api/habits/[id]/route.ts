import { readId, respondWithToday } from "@/lib/api";
import { archiveHabit } from "@/lib/today/habits";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/habits/[id]">) {
  return respondWithToday(async (context) => archiveHabit(context, await readId(params)));
}
