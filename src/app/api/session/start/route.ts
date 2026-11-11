import { respondWithToday } from "@/lib/api";
import { startSession } from "@/lib/today/session";

export async function POST() {
  return respondWithToday(startSession);
}
