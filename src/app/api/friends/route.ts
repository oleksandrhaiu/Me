import { requireUserId, respond } from "@/lib/api";
import { getStandings, listFriends } from "@/lib/people/people";

export async function GET() {
  return respond(async () => {
    const userId = await requireUserId();
    const [people, table] = await Promise.all([listFriends(userId), getStandings(userId)]);
    return { people, table };
  });
}
