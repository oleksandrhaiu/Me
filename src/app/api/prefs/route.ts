import { readJson, respondWithToday } from "@/lib/api";
import { readPrefs } from "@/lib/rules/prefs";
import { unwrap } from "@/lib/today/context";

/**
 * Переключатели настроек: режим очков, вопрос об очках, привычки в «Сегодня», меню телефона,
 * оформление. Ответ — день уже с новыми настройками: настройки прочитаны до записи, поэтому
 * правим и их, иначе экран на миг вернул бы старую тему, а новую показал только при обновлении.
 */
export async function PATCH(request: Request) {
  return respondWithToday(async (context) => {
    const row = readPrefs(await readJson(request));
    unwrap(await context.db.from("settings").update(row).eq("user_id", context.userId));
    Object.assign(context.settings, row);
  });
}
