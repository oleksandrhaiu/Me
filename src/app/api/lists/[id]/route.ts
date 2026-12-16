import { readId, readJson, respondWithToday } from "@/lib/api";
import { deleteList, readListTitle, renameList } from "@/lib/today/lists";

type Context = RouteContext<"/api/lists/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await renameList(context, await readId(params), readListTitle(body.title));
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteList(context, await readId(params)));
}
