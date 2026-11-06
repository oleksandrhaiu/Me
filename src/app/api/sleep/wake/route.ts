import { respondWithToday } from "@/lib/api";
import { recordSleep } from "@/lib/today/sleep";

export async function POST() {
  return respondWithToday((userId) => recordSleep(userId, "wake", "button"));
}
