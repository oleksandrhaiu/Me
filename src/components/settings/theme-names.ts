import { t } from "@/lib/i18n";
import type { Theme } from "@/lib/rules/appearance";

export const THEME_NAMES: Record<Theme, () => string> = {
  gloria: () => t("Глория"),
  cloud: () => t("Облако"),
  dawn: () => t("Рассвет"),
  pine: () => t("Хвоя"),
  ink: () => t("Чернила"),
  kunzite: () => t("Кунцит"),
  ocean: () => t("Океан"),
  mint: () => t("Мята"),
  coral: () => t("Коралл"),
  rose: () => t("Роза"),
  graphite: () => t("Графит"),
  "silent-hill": () => "Silent Hill",
};
