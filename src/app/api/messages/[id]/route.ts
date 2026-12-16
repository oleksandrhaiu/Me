import { readId, requireUserId, respond } from "@/lib/api";
import { deleteMessage } from "@/lib/people/people";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/messages/[id]">) {
  return respond(async () => {
    await deleteMessage(await requireUserId(), await readId(params));
    return { ok: true };
  });
}
