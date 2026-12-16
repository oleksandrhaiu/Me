import { readId, requireUserId, respond } from "@/lib/api";
import { setBlocked } from "@/lib/people/people";

type Context = RouteContext<"/api/people/[id]/block">;

const set = (blocked: boolean) => (_request: Request, { params }: Context) =>
  respond(async () => {
    await setBlocked(await requireUserId(), await readId(params), blocked);
    return { ok: true };
  });

export const POST = set(true);
export const DELETE = set(false);
