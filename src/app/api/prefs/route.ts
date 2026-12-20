import { readJson, respondWithToday } from "@/lib/api";
import { readPrefs } from "@/lib/rules/prefs";
import { unwrap } from "@/lib/today/context";

/** Переключатели настроек: режим очков, вопрос об очках, привычки в «Сегодня», меню телефона, оформление. */
export async function PATCH(request: Request) {
  return respondWithToday(async ({ db, userId }) => {
    const row = readPrefs(await readJson(request));
    unwrap(await db.from("settings").update(row).eq("user_id", userId));
  });
}
