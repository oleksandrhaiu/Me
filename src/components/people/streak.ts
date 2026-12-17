const DAYS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "день", few: "дня" };

/** «12 дней». */
export const formatDays = (days: number) =>
  `${days} ${DAYS[new Intl.PluralRules("ru").select(days)] ?? "дней"}`;
