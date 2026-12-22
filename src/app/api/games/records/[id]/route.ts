import { readId, readJson, respondWithToday } from "@/lib/api";
import { readGameRecord } from "@/lib/api-games";
import { deleteGameRecord, updateGameRecord } from "@/lib/today/game-records";

type Context = RouteContext<"/api/games/records/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await updateGameRecord(context, await readId(params), readGameRecord(body), body.start);
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteGameRecord(context, await readId(params)));
}
