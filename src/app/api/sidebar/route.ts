import { readJson, respondWithToday } from "@/lib/api";
import { parseSidebar, readSidebar } from "@/lib/rules/sidebar";
import { unwrap } from "@/lib/today/context";

export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    const sidebar = parseSidebar(body);
    // Вкладка, открытая до обновления, порядка меню не знает: её запрос его не стирает.
    if (body.nav === undefined) sidebar.nav = readSidebar(context.settings.sidebar).nav;
    unwrap(
      await context.db
        .from("settings")
        .update({ sidebar: { ...sidebar } })
        .eq("user_id", context.userId),
    );
    // Состояние собирается из уже прочитанных настроек.
    context.settings.sidebar = { ...sidebar };
  });
}
