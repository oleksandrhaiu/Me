import { readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { URGE_ACTIONS, isMotive, isScore, type UrgeAction } from "@/lib/rules/play";
import { logUrge } from "@/lib/today/session";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { intensity, after = null, motive = null, action, resisted } = await readJson(request);
    if (
      !isScore(intensity, 0, 10) ||
      (after !== null && !isScore(after, 0, 10)) ||
      (motive !== null && !isMotive(motive)) ||
      !URGE_ACTIONS.includes(action as UrgeAction) ||
      typeof resisted !== "boolean"
    ) {
      throw new RuleError("Неверный запрос", 400);
    }
    await logUrge(context, {
      intensity,
      intensity_after: after,
      motive,
      action: action as UrgeAction,
      resisted,
    });
  });
}
