import { requireUserId, respond } from "@/lib/api";
import { listFriends } from "@/lib/people/people";

export async function GET() {
  return respond(async () => listFriends(await requireUserId()));
}
