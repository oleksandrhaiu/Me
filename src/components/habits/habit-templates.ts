import { t } from "@/lib/i18n";
import type { HabitPatch } from "@/lib/rules/optimistic";

/** Готовая привычка: всё, кроме названия и смайлика, можно не указывать. */
export type HabitTemplate = HabitPatch & { name: string; emoji: string };

export interface TemplateGroup {
  key: string;
  title: string;
  items: HabitTemplate[];
}

const times = (count: number) => ({ times: count });
const WEEKDAYS = [1, 2, 3, 4, 5];

/**
 * Шаблоны по темам. Количество — только там, где его правда набирают за день по частям, остальное
 * отмечают одним нажатием. Напоминаний не ставим: время у каждого своё.
 */
export const templateGroups = (): TemplateGroup[] => [
  {
    key: "health",
    title: t("Здоровье"),
    items: [
      {
        emoji: "💧",
        name: t("Пить воду"),
        color: "blue",
        goal: 8,
        unit: t("стаканов"),
        step: 1,
      },
      { emoji: "🌙", name: t("Режим сна"), color: "violet", link: "sleep" },
      {
        emoji: "⏰",
        name: t("Встать вовремя"),
        color: "amber",
        part: "morning",
        link: "wake",
      },
      { emoji: "💊", name: t("Витамины"), color: "coral", part: "morning" },
      {
        emoji: "🪥",
        name: t("Чистить зубы вечером"),
        color: "teal",
        part: "evening",
      },
      { emoji: "🦷", name: t("Зубная нить"), color: "teal", part: "evening" },
      { emoji: "🧴", name: t("Уход за кожей"), color: "rose", part: "evening" },
      {
        emoji: "🚿",
        name: t("Контрастный душ"),
        color: "blue",
        part: "morning",
      },
      {
        emoji: "👀",
        name: t("Отдых для глаз"),
        color: "green",
        part: "day",
        weekdays: WEEKDAYS,
      },
      { emoji: "☀️", name: t("Побыть на солнце"), color: "amber", part: "day" },
    ],
  },
  {
    key: "sport",
    title: t("Спорт"),
    items: [
      {
        emoji: "🤸",
        name: t("Утренняя зарядка"),
        color: "amber",
        part: "morning",
      },
      {
        emoji: "🚶",
        name: t("Шаги"),
        color: "green",
        goal: 8000,
        unit: t("шагов"),
        step: 1000,
      },
      {
        emoji: "🏋️",
        name: t("Тренировка"),
        color: "coral",
        weekdays: times(3),
      },
      { emoji: "🏃", name: t("Пробежка"), color: "blue", weekdays: times(3) },
      {
        emoji: "💪",
        name: t("Отжимания"),
        color: "coral",
        goal: 50,
        unit: t("раз"),
        step: 10,
      },
      { emoji: "🔥", name: t("Планка"), color: "rose" },
      { emoji: "🧘‍♀️", name: t("Растяжка"), color: "violet", part: "evening" },
      { emoji: "🚴", name: t("Велосипед"), color: "teal", weekdays: times(2) },
      { emoji: "🏊", name: t("Бассейн"), color: "blue", weekdays: times(2) },
    ],
  },
  {
    key: "food",
    title: t("Еда"),
    items: [
      { emoji: "🍳", name: t("Завтрак"), color: "amber", part: "morning" },
      {
        emoji: "🥦",
        name: t("Овощи и фрукты"),
        color: "green",
        goal: 5,
        unit: t("порций"),
        step: 1,
      },
      {
        emoji: "🍲",
        name: t("Готовить дома"),
        color: "coral",
        weekdays: times(4),
      },
      { emoji: "🐟", name: t("Рыба"), color: "blue", weekdays: times(2) },
      {
        emoji: "🍽️",
        name: t("Не есть на ночь"),
        color: "violet",
        part: "evening",
      },
      { emoji: "🥗", name: t("Записывать еду"), color: "teal" },
    ],
  },
  {
    key: "mind",
    title: t("Спокойствие"),
    items: [
      { emoji: "🧘", name: t("Медитация"), color: "violet", part: "morning" },
      { emoji: "📝", name: t("Дневник"), color: "amber", part: "evening" },
      {
        emoji: "🙏",
        name: t("Три хороших события за день"),
        color: "rose",
        part: "evening",
      },
      { emoji: "🫁", name: t("Дыхательные упражнения"), color: "teal" },
      { emoji: "🌳", name: t("Прогулка"), color: "green" },
      {
        emoji: "📵",
        name: t("Час без телефона перед сном"),
        color: "blue",
        part: "evening",
      },
      {
        emoji: "😌",
        name: t("Время для себя"),
        color: "rose",
        weekdays: times(2),
      },
    ],
  },
  {
    key: "work",
    title: t("Учёба и работа"),
    items: [
      {
        emoji: "📚",
        name: t("Чтение"),
        color: "coral",
        goal: 20,
        unit: t("страниц"),
        step: 5,
      },
      { emoji: "🗣️", name: t("Иностранный язык"), color: "blue" },
      {
        emoji: "💡",
        name: t("Учить новое"),
        color: "amber",
        goal: 30,
        unit: t("минут"),
        step: 10,
      },
      {
        emoji: "💻",
        name: t("Программирование"),
        color: "violet",
        weekdays: WEEKDAYS,
      },
      {
        emoji: "🎯",
        name: t("Главная задача дня"),
        color: "rose",
        part: "morning",
        weekdays: WEEKDAYS,
      },
      {
        emoji: "📅",
        name: t("План на завтра"),
        color: "teal",
        part: "evening",
      },
      {
        emoji: "📧",
        name: t("Разобрать почту"),
        color: "slate",
        part: "day",
        weekdays: WEEKDAYS,
      },
      { emoji: "📈", name: t("Итоги недели"), color: "green", weekdays: [7] },
    ],
  },
  {
    key: "home",
    title: t("Дом и дела"),
    items: [
      {
        emoji: "🛏️",
        name: t("Заправить кровать"),
        color: "blue",
        part: "morning",
      },
      { emoji: "🧹", name: t("Уборка"), color: "teal", weekdays: [6] },
      {
        emoji: "🧽",
        name: t("Помыть посуду"),
        color: "amber",
        part: "evening",
      },
      { emoji: "🧺", name: t("Стирка"), color: "violet", weekdays: times(1) },
      {
        emoji: "🪴",
        name: t("Полить цветы"),
        color: "green",
        weekdays: times(2),
      },
      {
        emoji: "💰",
        name: t("Записать расходы"),
        color: "green",
        part: "evening",
      },
      {
        emoji: "🐷",
        name: t("Отложить деньги"),
        color: "rose",
        weekdays: times(1),
      },
      {
        emoji: "🐶",
        name: t("Погулять с собакой"),
        color: "coral",
        goal: 2,
        unit: t("раз"),
        step: 1,
      },
    ],
  },
  {
    key: "hobby",
    title: t("Хобби и близкие"),
    items: [
      {
        emoji: "📞",
        name: t("Позвонить родным"),
        color: "coral",
        weekdays: times(2),
      },
      {
        emoji: "🤝",
        name: t("Встреча с друзьями"),
        color: "amber",
        weekdays: times(1),
      },
      {
        emoji: "👨‍👩‍👧",
        name: t("Время с семьёй"),
        color: "rose",
        part: "evening",
      },
      {
        emoji: "🎨",
        name: t("Рисование"),
        color: "violet",
        weekdays: times(3),
      },
      {
        emoji: "🎸",
        name: t("Музыкальный инструмент"),
        color: "coral",
        weekdays: times(4),
      },
      {
        emoji: "✍️",
        name: t("Писать тексты"),
        color: "blue",
        goal: 300,
        unit: t("слов"),
        step: 100,
      },
      { emoji: "📷", name: t("Фото дня"), color: "teal" },
    ],
  },
  {
    key: "without",
    title: t("Отказаться"),
    items: [
      { emoji: "🚭", name: t("Без сигарет"), color: "slate" },
      { emoji: "🍺", name: t("Без алкоголя"), color: "amber" },
      { emoji: "🍩", name: t("Без сладкого"), color: "rose" },
      { emoji: "🍔", name: t("Без фастфуда"), color: "coral" },
      {
        emoji: "☕",
        name: t("Без кофе после обеда"),
        color: "coral",
        part: "day",
      },
      { emoji: "📱", name: t("Без соцсетей"), color: "blue" },
      { emoji: "💳", name: t("Без лишних покупок"), color: "green" },
    ],
  },
];
