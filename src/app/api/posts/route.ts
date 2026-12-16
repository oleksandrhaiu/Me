import { readJson, readNewId, readText, requireUserId, respond } from "@/lib/api";
import { addPost, listPosts } from "@/lib/people/people";
import { buildShare, readShare } from "@/lib/people/share";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";

export async function GET(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const params = new URL(request.url).searchParams;
    const before = params.get("before") ?? undefined;
    if (before && Number.isNaN(Date.parse(before))) throw new RuleError("Неверный запрос", 400);
    return listPosts(userId, { before, person: readNewId(params.get("person") ?? undefined) });
  });
}

export async function POST(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const body = await readJson(request);
    const share = readShare(body.share);
    await addPost(
      userId,
      readNewId(body.id) ?? crypto.randomUUID(),
      readText(body.text, 2000),
      share && (await buildShare(await loadContext(userId), share)),
    );
    return { ok: true };
  });
}
