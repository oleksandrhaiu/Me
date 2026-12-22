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
  "gloria-light": () => t("Глория"),
  "cloud-light": () => t("Облако"),
  "dawn-light": () => t("Рассвет"),
  "pine-light": () => t("Хвоя"),
  "ink-light": () => t("Чернила"),
  "mint-light": () => t("Мята"),
  "rose-light": () => t("Роза"),
  "kunzite-light": () => t("Кунцит"),
  "silent-hill": () => "Silent Hill",
};
