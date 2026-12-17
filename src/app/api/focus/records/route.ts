import { readJson, readLink, readNewId, respondWithToday } from "@/lib/api";
import { readEntry } from "@/lib/api-focus";
import { readDay } from "@/lib/progress/day";
import { addRecord } from "@/lib/today/focus-extras";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addRecord(
      context,
      readNewId(body.id),
      readEntry(body),
      body.start,
      readDay(body.day ?? context.dayDate, context.dayDate),
      readLink(body.taskId) ?? null,
    );
  });
}
