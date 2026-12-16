import { readText, requireUserId, respond } from "@/lib/api";
import { findPeople } from "@/lib/people/people";

export async function GET(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const query = readText(new URL(request.url).searchParams.get("q") ?? "", 40);
    return findPeople(userId, { query });
  });
}
