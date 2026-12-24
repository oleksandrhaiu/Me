import { ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

/**
 * Разделы настроек: у каждого своя страница /settings/<id>, а в меню они стоят группами. Подпись видна
 * в списке на телефоне: по ней понятно, что внутри, ещё до нажатия.
 */
const SECTIONS = {
  profile: {
    icon: ICONS.user,
    title: () => t("Аккаунт"),
    note: () => t("Имя, фото, вход, данные"),
  },
  privacy: {
    icon: ICONS.lock,
    title: () => t("Приватность"),
    note: () => t("Что видят друзья и остальные"),
  },
  appearance: {
    icon: ICONS.drop,
    title: () => t("Оформление"),
    note: () => t("Тема, цвета, фон"),
  },
  notifications: {
    icon: ICONS.bell,
    title: () => t("Уведомления"),
    note: () => t("Что присылать и когда молчать"),
  },
  tasks: {
    icon: ICONS.done,
    title: () => t("Задачи"),
    note: () => t("Вкладки и что видно в «Сегодня»"),
  },
  points: {
    icon: ICONS.star,
    title: () => t("Очки и игры"),
    note: () => t("Режим, цель дня, время игр"),
  },
  general: {
    icon: ICONS.settings,
    title: () => t("Язык и день"),
    note: () => t("Язык, нижнее меню, начало дня"),
  },
  guide: {
    icon: ICONS.edit,
    title: () => t("Помощь"),
    note: () => t("Быстрый ввод и знакомство"),
  },
};
export type SettingsSection = keyof typeof SECTIONS;

/** Группы без подписей: разделов мало, их делит воздух. */
export const SETTINGS_GROUPS: SettingsSection[][] = [
  ["profile", "privacy"],
  ["appearance", "notifications", "tasks", "points"],
  ["general", "guide"],
];

/** Прежние разделы, которые вошли в другие: старые ссылки продолжают работать. */
export const MOVED_SECTIONS: Record<string, SettingsSection> = {
  look: "general",
  day: "general",
  data: "profile",
  apps: "general",
};

export const isSettingsSection = (value: string): value is SettingsSection =>
  Object.hasOwn(SECTIONS, value);
export const sectionTitle = (id: SettingsSection) => SECTIONS[id].title();
export const sectionNote = (id: SettingsSection) => SECTIONS[id].note();
export const sectionIcon = (id: SettingsSection) => SECTIONS[id].icon;
export const sectionHref = (id: SettingsSection) => `/settings/${id}`;
