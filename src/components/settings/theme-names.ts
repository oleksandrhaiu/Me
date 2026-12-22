import { t } from "@/lib/i18n";
import type { Theme } from "@/lib/rules/appearance";

export const THEME_NAMES: Record<Theme, () => string> = {
  kunzite: () => t("Кунцит"),
  ocean: () => t("Океан"),
  mint: () => t("Мята"),
  coral: () => t("Коралл"),
  rose: () => t("Роза"),
  graphite: () => t("Графит"),
  basement: () => t("Подвал"),
  neon: () => t("Неон"),
  nest: () => t("Гнездо"),
  blocks: () => t("Блоки"),
  grace: () => t("Благодать"),
  ancients: () => t("Древние"),
  tavern: () => t("Таверна"),
  farm: () => t("Ферма"),
};
