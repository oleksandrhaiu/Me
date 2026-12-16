import { readId, requireUserId, respond } from "@/lib/api";
import { deleteComment } from "@/lib/people/people";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/comments/[id]">) {
  return respond(async () => {
    await deleteComment(await requireUserId(), await readId(params));
    return { ok: true };
  });
}
