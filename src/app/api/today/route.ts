import { respondWithToday } from "@/lib/api";

export async function GET() {
  return respondWithToday();
}
