import { readJson, readNewId, respondWithToday } from "@/lib/api";
import { addFolder, readFolder } from "@/lib/today/lists";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addFolder(context, readNewId(body.id), readFolder(body));
  });
}
