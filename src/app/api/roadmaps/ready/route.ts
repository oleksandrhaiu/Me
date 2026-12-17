import { requireUserId, respond } from "@/lib/api";
import { listReady } from "@/lib/roadmap-sh";

/** Готовые карты roadmap.sh: только названия. */
export async function GET() {
  return respond(async () => {
    await requireUserId();
    return listReady();
  });
}
