import "server-only";
import { readText } from "@/lib/api";
import { t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { isScore } from "@/lib/rules/play";

const MAX_HOURS = 12;

/** Игра и длительность записи вручную. */
export function readGameRecord(body: Record<string, unknown>) {
  const game = readText(body.title, 60);
  if (!game) throw new RuleError(t("Напиши название"), 422);
  const { minutes } = body;
  if (!isScore(minutes, 1, MAX_HOURS * 60)) {
    throw new RuleError(t("Время — от 1 минуты до {0} часов", MAX_HOURS), 422);
  }
  return { game, minutes };
}
