import { readJson, readNewId, respondWithToday } from "@/lib/api";
import { readEntry } from "@/lib/api-focus";
import { addPreset } from "@/lib/today/focus-extras";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addPreset(context, readNewId(body.id), readEntry(body));
  });
}
