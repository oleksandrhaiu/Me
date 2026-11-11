import { respondWithToday } from "@/lib/api";
import { stopSession } from "@/lib/today/session";

export async function POST() {
  return respondWithToday(stopSession);
}
