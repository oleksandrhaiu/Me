import { readId, readJson, readNewId, respondWithToday } from "@/lib/api";
import { duplicateList } from "@/lib/today/lists";

export async function POST(request: Request, { params }: RouteContext<"/api/lists/[id]/copy">) {
  return respondWithToday(async (context) => {
    const { listId } = await readJson(request);
    await duplicateList(context, await readId(params), readNewId(listId) ?? crypto.randomUUID());
  });
}
