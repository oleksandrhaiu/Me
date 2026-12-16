import { readJson, readNewId, requireUserId, respond } from "@/lib/api";
import { report } from "@/lib/people/people";
import { RuleError } from "@/lib/rules/error";

export async function POST(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { kind, id } = await readJson(request);
    const target = readNewId(id);
    if (!target || (kind !== "post" && kind !== "comment" && kind !== "message")) {
      throw new RuleError("Неверный запрос", 400);
    }
    await report(userId, kind, target);
    return { ok: true };
  });
}
