import { readId, readJson, readLink, respondWithToday } from "@/lib/api";
import { addNodeTask, fillList } from "@/lib/roadmap-tasks";
import { readTaskDay } from "@/lib/rules/tasks";

/** С блоком берёт в дела его, без блока — собирает из карты вкладку. */
export async function POST(request: Request, { params }: RouteContext<"/api/roadmaps/[id]/tasks">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const { nodeId, day } = await readJson(request);
    const node = readLink(nodeId);
    if (node) await addNodeTask(context, id, node, readTaskDay(day, context.dayDate));
    else await fillList(context, id);
  });
}
