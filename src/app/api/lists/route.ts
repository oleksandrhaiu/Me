import { readJson, readNewId, respondWithToday } from "@/lib/api";
import { addList, readListTitle } from "@/lib/today/lists";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addList(context, readNewId(body.id), readListTitle(body.title));
  });
}
