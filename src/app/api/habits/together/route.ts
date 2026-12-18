import { readJson, readNewId, respond, respondWithToday, requireUserId } from "@/lib/api";
import { t } from "@/lib/i18n";
import { answerInvite, loadTogether } from "@/lib/people/habits";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";

/** Друзья в совместных привычках и приглашения. */
export async function GET() {
  return respond(async () => loadTogether(await loadContext(await requireUserId())));
}

/** Ответ на приглашение: { habitId, accept, id } — id новой привычки, если согласился. */
export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const habitId = readNewId(body.habitId);
    if (!habitId || typeof body.accept !== "boolean") {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    await answerInvite(context, habitId, body.accept, readNewId(body.id));
  });
}
