import { readId, requireUserId, respond } from "@/lib/api";
import { addFriend, removeFriend } from "@/lib/people/people";

type Context = RouteContext<"/api/friends/[id]">;

const change =
  (action: (userId: string, id: string) => Promise<void>) =>
  (_request: Request, { params }: Context) =>
    respond(async () => {
      await action(await requireUserId(), await readId(params));
      return { ok: true };
    });

export const POST = change(addFriend);
export const DELETE = change(removeFriend);
