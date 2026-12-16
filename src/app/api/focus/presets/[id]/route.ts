import { readId, readJson, respondWithToday } from "@/lib/api";
import { readEntry } from "@/lib/api-focus";
import { deletePreset, updatePreset } from "@/lib/today/focus-extras";

type Context = RouteContext<"/api/focus/presets/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await updatePreset(context, await readId(params), readEntry(body));
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deletePreset(context, await readId(params)));
}
