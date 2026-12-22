import { requireUserId, respond } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { t } from "@/lib/i18n";
import { loadContext } from "@/lib/today/context";
import { getTaskHistory } from "@/lib/today/task-history";

/** Порция выполненных или корзины: ?kind=done|archive&from=10&q=текст. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return respond(async () => {
    const kind = params.get("kind");
    const from = Number(params.get("from") ?? 0);
    if ((kind !== "done" && kind !== "archive") || !Number.isInteger(from) || from < 0) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    const context = await loadContext(await requireUserId());
    return getTaskHistory(context, kind, { from, query: params.get("q") ?? "" });
  });
}
