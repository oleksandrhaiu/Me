import { t } from "@/lib/i18n";

/** Разделы настроек: у каждого своя страница /settings/<id>. Порядок — как в меню слева. */
export const SETTINGS_SECTIONS = [
  "profile",
  "appearance",
  "look",
  "tasks",
  "points",
  "day",
  "apps",
  "data",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const isSettingsSection = (value: string): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection);

export function sectionTitle(id: SettingsSection): string {
  return {
    profile: () => t("Профиль"),
    appearance: () => t("Оформление"),
    look: () => t("Язык и меню"),
    tasks: () => t("Задачи"),
    points: () => t("Очки и игры"),
    day: () => t("День"),
    apps: () => t("Уведомления и приложения"),
    data: () => t("Данные"),
  }[id]();
}

export const sectionHref = (id: SettingsSection) => `/settings/${id}`;
