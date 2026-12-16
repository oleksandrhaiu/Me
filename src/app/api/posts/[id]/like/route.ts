import { readId, requireUserId, respond } from "@/lib/api";
import { likePost } from "@/lib/people/people";

type Context = RouteContext<"/api/posts/[id]/like">;

const set = (liked: boolean) => (_request: Request, { params }: Context) =>
  respond(async () => {
    await likePost(await requireUserId(), await readId(params), liked);
    return { ok: true };
  });

export const POST = set(true);
export const DELETE = set(false);
