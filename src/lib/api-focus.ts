import { t } from "@/lib/i18n";
import "server-only";
import { readText } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { readMinutes } from "@/lib/rules/focus-record";

/** Название и длительность: общие для своих таймеров и записей. */
export function readEntry(body: Record<string, unknown>) {
  const title = readText(body.title, 100);
  if (!title) throw new RuleError(t("Напиши название"), 422);
  return { title, minutes: readMinutes(body.minutes) };
}
