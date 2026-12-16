import { requireUserId, respond } from "@/lib/api";
import { listChats } from "@/lib/people/people";

export async function GET() {
  return respond(async () => listChats(await requireUserId()));
}
