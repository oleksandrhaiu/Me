import { readJson, respondWithToday } from "@/lib/api";
import { parseSidebar } from "@/lib/rules/sidebar";
import { unwrap } from "@/lib/today/context";

export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const sidebar = parseSidebar(await readJson(request));
    unwrap(
      await context.db.from("settings").update({ sidebar: { ...sidebar } }).eq("user_id", context.userId),
    );
    // Состояние собирается из уже прочитанных настроек.
    context.settings.sidebar = { ...sidebar };
  });
}
