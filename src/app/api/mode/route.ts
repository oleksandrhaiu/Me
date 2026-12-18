import { t } from "@/lib/i18n";
import { readJson, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { setSickDay, spendGraceDay } from "@/lib/today/modes";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const { mode, on, target } = await readJson(request);
    if (mode === "sick" && typeof on === "boolean") return setSickDay(context, on);
    if (mode === "grace" && (target === "sleep" || target === "slots" || target === "habit")) {
      return spendGraceDay(context, target);
    }
    throw new RuleError(t("Неверный запрос"), 400);
  });
}
