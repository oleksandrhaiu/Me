import { readJson, readNewId, respondWithToday } from "@/lib/api";
import { copyList } from "@/lib/people/share";
import { RuleError } from "@/lib/rules/error";

/** Забирает себе список, которым поделились. */
export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const id = readNewId(body.id);
    if (!id) throw new RuleError("Неверный запрос", 400);
    await copyList(context, id, readNewId(body.listId));
  });
}
