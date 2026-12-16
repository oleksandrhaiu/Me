import { readId, readJson, readNewId, readText, requireUserId, respond } from "@/lib/api";
import { addComment, listComments } from "@/lib/people/people";

type Context = RouteContext<"/api/posts/[id]/comments">;

export async function GET(_request: Request, { params }: Context) {
  return respond(async () => listComments(await requireUserId(), await readId(params)));
}

export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const userId = await requireUserId();
    const body = await readJson(request);
    await addComment(
      userId,
      await readId(params),
      readNewId(body.id) ?? crypto.randomUUID(),
      readText(body.text, 1000),
    );
    return { ok: true };
  });
}
