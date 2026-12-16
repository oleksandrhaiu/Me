import { readJson, requireUserId, respond } from "@/lib/api";
import { buildShare, readShare } from "@/lib/people/share";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";

/** Показывает, что именно увидят другие. Ничего не отправляет. */
export async function POST(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const share = readShare(await readJson(request));
    if (!share) throw new RuleError("Неверный запрос", 400);
    return buildShare(await loadContext(userId), share);
  });
}
