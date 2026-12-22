import { readJson, readNewId, respondWithToday } from "@/lib/api";
import { readGameRecord } from "@/lib/api-games";
import { readDay } from "@/lib/progress/day";
import { addGameRecord } from "@/lib/today/game-records";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addGameRecord(
      context,
      readNewId(body.id),
      readGameRecord(body),
      body.start,
      readDay(body.day ?? context.dayDate, context.dayDate),
    );
  });
}
