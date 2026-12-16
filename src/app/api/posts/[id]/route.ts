import { readId, requireUserId, respond } from "@/lib/api";
import { deletePost } from "@/lib/people/people";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/posts/[id]">) {
  return respond(async () => {
    await deletePost(await requireUserId(), await readId(params));
    return { ok: true };
  });
}
