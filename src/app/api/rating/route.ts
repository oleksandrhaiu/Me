import { readJson, requireUserId, respond } from "@/lib/api";
import { getRating, joinRating } from "@/lib/people/people";
import { RuleError } from "@/lib/rules/error";

export async function GET(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const params = new URL(request.url).searchParams;
    return getRating(userId, {
      days: params.get("period") === "week" ? 7 : undefined,
      friends: params.get("who") === "friends",
    });
  });
}

export async function PUT(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { on } = await readJson(request);
    if (typeof on !== "boolean") throw new RuleError("Неверный запрос", 400);
    await joinRating(userId, on);
    return { ok: true };
  });
}
