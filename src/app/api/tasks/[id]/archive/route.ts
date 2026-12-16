import { readId, respondWithToday } from "@/lib/api";
import { archiveTask } from "@/lib/today/tasks";

type Context = RouteContext<"/api/tasks/[id]/archive">;

export async function POST(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => archiveTask(context, await readId(params), true));
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => archiveTask(context, await readId(params), false));
}
