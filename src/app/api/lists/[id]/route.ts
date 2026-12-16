import { readId, readJson, respondWithToday } from "@/lib/api";
import { deleteList, readList, updateList } from "@/lib/today/lists";

type Context = RouteContext<"/api/lists/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await updateList(context, await readId(params), readList(body));
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteList(context, await readId(params)));
}
