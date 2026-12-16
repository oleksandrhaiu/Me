import { requireUserId, respond } from "@/lib/api";
import { countUnread } from "@/lib/people/people";

export async function GET() {
  return respond(async () => ({ count: await countUnread(await requireUserId()) }));
}
