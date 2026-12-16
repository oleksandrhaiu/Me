import { readId, readJson, respondWithToday } from "@/lib/api";
import { deleteFolder, readFolder, updateFolder } from "@/lib/today/lists";

type Context = RouteContext<"/api/folders/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await updateFolder(context, await readId(params), readFolder(body));
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteFolder(context, await readId(params)));
}
