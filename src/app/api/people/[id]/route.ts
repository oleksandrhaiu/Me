import { readId, requireUserId, respond } from "@/lib/api";
import { getPersonPage } from "@/lib/people/activity";

export async function GET(_request: Request, { params }: RouteContext<"/api/people/[id]">) {
  return respond(async () => getPersonPage(await requireUserId(), await readId(params)));
}
