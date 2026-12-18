import { readJson, respondWithToday } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { unwrap } from "@/lib/today/context";

const MAX_FAVORITES = 40;

/** Избранные игры целиком, в нужном порядке. */
export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const { games } = await readJson(request);
    const valid =
      Array.isArray(games) &&
      games.length <= MAX_FAVORITES &&
      games.every((name) => typeof name === "string" && name.trim() && name.length <= 60);
    if (!valid) throw new RuleError(t("Неверный запрос"), 400);
    const favorite_games = [...new Set((games as string[]).map((name) => name.trim()))];
    unwrap(
      await context.db.from("settings").update({ favorite_games }).eq("user_id", context.userId),
    );
    context.settings.favorite_games = favorite_games;
  });
}
