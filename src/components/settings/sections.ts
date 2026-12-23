import { ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

/**
 * Разделы настроек: у каждого своя страница /settings/<id>, а в меню они стоят группами. Подпись видна
 * в списке на телефоне: по ней понятно, что внутри, ещё до нажатия.
 */
const SECTIONS = {
  profile: { icon: ICONS.user, title: () => t("Профиль"), note: () => t("Имя, фото, вход") },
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
  general: {
    icon: ICONS.settings,
    title: () => t("Общие"),
    note: () => t("Язык, нижнее меню, начало дня"),
  },
  notifications: {
    icon: ICONS.bell,
    title: () => t("Уведомления"),
    note: () => t("Напоминания, план на день, тихие часы"),
  },
  apps: {
    icon: ICONS.phone,
    title: () => t("Приложения и данные"),
    note: () => t("Автоотметка сна, скачать своё"),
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
  guide: {
    icon: ICONS.edit,
    title: () => t("Быстрый ввод"),
    note: () => t("Как написать задачу, чтобы срок и список встали сами"),
  },
};
export type SettingsSection = keyof typeof SECTIONS;

export const SETTINGS_GROUPS: { title: (() => string) | null; ids: SettingsSection[] }[] = [
  { title: null, ids: ["profile", "privacy"] },
  {
    title: () => t("Приложение"),
    ids: ["appearance", "general", "notifications", "apps"],
  },
  { title: () => t("Задачи и очки"), ids: ["tasks", "points"] },
  { title: () => t("Помощь"), ids: ["guide"] },
];

/** Прежние разделы, которые вошли в другие: старые ссылки продолжают работать. */
export const MOVED_SECTIONS: Record<string, SettingsSection> = {
  look: "general",
  day: "general",
  data: "apps",
};

export const isSettingsSection = (value: string): value is SettingsSection =>
  Object.hasOwn(SECTIONS, value);
export const sectionTitle = (id: SettingsSection) => SECTIONS[id].title();
export const sectionNote = (id: SettingsSection) => SECTIONS[id].note();
export const sectionIcon = (id: SettingsSection) => SECTIONS[id].icon;
export const sectionHref = (id: SettingsSection) => `/settings/${id}`;
