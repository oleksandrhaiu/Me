import { readId, readJson, readLink, respondWithToday } from "@/lib/api";
import { readEntry } from "@/lib/api-focus";
import { deleteRecord, updateRecord } from "@/lib/today/focus-extras";

type Context = RouteContext<"/api/focus/records/[id]">;

export async function PATCH(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await updateRecord(
      context,
      await readId(params),
      readEntry(body),
      body.start,
      readLink(body.taskId),
    );
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) => deleteRecord(context, await readId(params)));
}
