import { readId, requireUserId, respond } from "@/lib/api";
import { getPerson } from "@/lib/people/people";

export async function GET(_request: Request, { params }: RouteContext<"/api/people/[id]">) {
  return respond(async () => getPerson(await requireUserId(), await readId(params)));
}
