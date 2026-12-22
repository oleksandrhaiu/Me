import { ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import type { Coach, Trouble } from "@/lib/rules/sleep-plan";

/**
 * Статьи о сне: коротко, что делать и почему. Каждое число — из источника под статьёй, новое без
 * источника не добавляем.
 */
export interface Guide {
  slug: string;
  icon: string;
  title: string;
  /** Одна строка в списке. */
  about: string;
  steps: { title: string; text: string }[];
  sources: { name: string; url: string }[];
}

const SOURCES = {
  bbti: {
    name: "AASM: Brief Behavioral Treatment for Insomnia",
    url: "https://aasm.org/wp-content/uploads/2025/11/ProviderFS_BBTI_updated-2025_final.pdf",
  },
  stimulus: {
    name: "AASM: Treatments for Insomnia",
    url: "https://aasm.org/new-guideline-supports-behavioral-psychological-treatments-for-insomnia/",
  },
  bath: {
    name: "Haghayegh et al., 2019",
    url: "https://pubmed.ncbi.nlm.nih.gov/31102877/",
  },
  regularity: {
    name: "National Sleep Foundation, 2023",
    url: "https://pubmed.ncbi.nlm.nih.gov/37684151/",
  },
  catchUp: {
    name: "National Sleep Foundation: Sleep Timing",
    url: "https://www.thensf.org/sleep-schedules-sleep-timing-guideline/",
  },
  shift: {
    name: "Revell et al., 2006",
    url: "https://pubmed.ncbi.nlm.nih.gov/16263827/",
  },
  eveningLight: {
    name: "Burgess, 2012",
    url: "https://pubmed.ncbi.nlm.nih.gov/22889464/",
  },
  light: {
    name: "Brown et al., 2022",
    url: "https://pubmed.ncbi.nlm.nih.gov/35298459/",
  },
  caffeine: {
    name: "Gardiner et al., 2023",
    url: "https://pubmed.ncbi.nlm.nih.gov/36870101/",
  },
  hygiene: {
    name: "Sleep hygiene, PMC",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10204879/table/t1-cvj_06_579",
  },
  nap: {
    name: "Brooks & Lack, 2006",
    url: "https://pubmed.ncbi.nlm.nih.gov/16796222/",
  },
  napTime: {
    name: "Sleep Foundation: Napping",
    url: "https://www.sleepfoundation.org/sleep-hygiene/napping",
  },
  inertia: {
    name: "CDC / NIOSH: Sleep inertia",
    url: "https://archive.cdc.gov/www_cdc_gov/niosh/work-hour-training-for-nurses/longhours/mod7/03.html",
  },
  duration: {
    name: "AASM: Seven or more",
    url: "https://pubmed.ncbi.nlm.nih.gov/25979105/",
  },
  insomnia: {
    name: "NHLBI: Insomnia",
    url: "https://www.nhlbi.nih.gov/health/insomnia/diagnosis",
  },
  disorders: {
    name: "American Psychiatric Association: Sleep Disorders",
    url: "https://psychiatry.org/patients-families/sleep-disorders/what-are-sleep-disorders",
  },
};

export const guides = (): Guide[] => [
  {
    slug: "fall-asleep",
    icon: ICONS.moon,
    title: t("Не могу уснуть"),
    about: t("Что делать, если лежишь и не спится"),
    steps: [
      {
        title: t("Не лежи без сна дольше 20 минут"),
        text: t(
          "Встань и займись чем-то скучным при слабом свете: бумажная книга, тихая музыка. Вернись, когда потянет в сон. Не помогло — повтори. Так мозг снова привыкает, что кровать — это сон, а не попытки уснуть.",
        ),
      },
      {
        title: t("Не смотри на часы"),
        text: t(
          "20 минут — на глаз. Подсчёт, сколько осталось до будильника, только будит. Поверни часы и телефон экраном вниз.",
        ),
      },
      {
        title: t("Ложись, когда хочется спать"),
        text: t(
          "Усталость и сонливость — разное. Глаза слипаются — пора. Если ложиться раньше, ты просто дольше лежишь без сна.",
        ),
      },
      {
        title: t("Кровать только для сна"),
        text: t("Сериалы, работа и лента — в другом месте. Даже если это соседний стул."),
      },
      {
        title: t("Тёплый душ за 1–2 часа"),
        text: t("Хватит 10 минут. После него тело остывает, и заснуть получается быстрее."),
      },
      {
        title: t("Вставай в обычное время"),
        text: t("Даже после плохой ночи. Поспишь до обеда — вечером снова не уснёшь."),
      },
    ],
    sources: [SOURCES.bbti, SOURCES.stimulus, SOURCES.bath],
  },
  {
    slug: "late-night",
    icon: ICONS.tired,
    title: t("Лёг слишком поздно"),
    about: t("Как пережить день и не сбить режим"),
    steps: [
      {
        title: t("Встань почти как обычно"),
        text: t(
          "Доспать можно, но не больше часа. Время подъёма держит внутренние часы: одна поздняя ночь их не собьёт, а подъём в обед — собьёт.",
        ),
      },
      {
        title: t("Сразу выйди на свет"),
        text: t(
          "Дневной свет утром будит и помогает вечером уснуть раньше. В пасмурный день тоже.",
        ),
      },
      {
        title: t("Вздремни 10–20 минут"),
        text: t("До 15:00 и с будильником. После 30 минут сна проснёшься разбитым."),
      },
      {
        title: t("Не спасайся кофе вечером"),
        text: t("Он отнимет сон и у следующей ночи. Последняя чашка — за 9 часов до отбоя."),
      },
      {
        title: t("Вечером ляг чуть раньше"),
        text: t(
          "На 30–60 минут, не больше: намного раньше просто не уснёшь. Остальное доберёшь за следующие ночи. Точное время — на странице сна.",
        ),
      },
      {
        title: t("За руль — осторожно"),
        text: t("Если клюёшь носом, не садись за руль. Недосып замедляет реакцию."),
      },
    ],
    sources: [SOURCES.regularity, SOURCES.catchUp, SOURCES.nap, SOURCES.caffeine],
  },
  {
    slug: "fix-schedule",
    icon: ICONS.repeat,
    title: t("Режим съехал"),
    about: t("Как вернуться к раннему отбою без мучений"),
    steps: [
      {
        title: t("Начни с подъёма"),
        text: t(
          "Одно и то же время каждый день, в выходные — не позже чем на час. Отбой подтянется за ним.",
        ),
      },
      {
        title: t("Двигайся шагами"),
        text: t(
          "Внутренние часы сдвигаются раньше примерно на полчаса в день, и то при ярком свете по утрам. По 15 минут за ночь — с запасом, так считает и наш план.",
        ),
      },
      {
        title: t("Утром — яркий свет"),
        text: t("Выйди на улицу сразу после подъёма. Утренний свет сдвигает сон раньше."),
      },
      {
        title: t("Вечером — тусклый"),
        text: t(
          "Вечерний свет отодвигает сон и съедает пользу утреннего. За час до отбоя выключи верхний свет и убавь экраны.",
        ),
      },
      {
        title: t("Сорвался — продолжай"),
        text: t("Одна поздняя ночь ничего не ломает. Встань вовремя и иди дальше с того же места."),
      },
    ],
    sources: [SOURCES.regularity, SOURCES.shift, SOURCES.eveningLight],
  },
  {
    slug: "night-waking",
    icon: ICONS.show,
    title: t("Просыпаюсь ночью"),
    about: t("Как уснуть снова и что будит"),
    steps: [
      {
        title: t("Просыпаться — нормально"),
        text: t("Короткие пробуждения бывают у всех. Плохо, когда потом долго не уснуть."),
      },
      {
        title: t("Не уснул за 20 минут — встань"),
        text: t("Тихое занятие при слабом свете, потом обратно. То же правило, что и вечером."),
      },
      {
        title: t("Телефон не трогай"),
        text: t("Яркий свет и новости будят. И не проверяй время."),
      },
      {
        title: t("Проверь алкоголь и кофе"),
        text: t(
          "Кофеин добавляет в среднем 12 минут ночного бодрствования. Алкоголь лучше закончить за 4 часа до сна.",
        ),
      },
      {
        title: t("Храпишь или задыхаешься — к врачу"),
        text: t("Паузы в дыхании во сне советами не лечатся."),
      },
    ],
    sources: [SOURCES.stimulus, SOURCES.caffeine, SOURCES.hygiene],
  },
  {
    slug: "wake-up",
    icon: ICONS.sun,
    title: t("Тяжело вставать"),
    about: t("Почему утром туман и как его убрать"),
    steps: [
      {
        title: t("Дай себе 30 минут"),
        text: t(
          "Туман после пробуждения обычно проходит за полчаса. После недосыпа — дольше. Это не значит, что ты плохо спал.",
        ),
      },
      {
        title: t("Включи свет и умойся"),
        text: t("Яркий свет и умывание возвращают бодрость быстрее."),
      },
      {
        title: t("Кофе — сразу, если пьёшь"),
        text: t("Он сокращает утренний туман, но действует примерно через 30 минут."),
      },
      {
        title: t("Вставай в одно время"),
        text: t("Когда подъём каждый день разный, тело не знает, к какому часу готовиться."),
      },
      {
        title: t("Посчитай сон"),
        text: t("Взрослому нужно 7 часов и больше. Если выходит меньше, дело не в силе воли."),
      },
    ],
    sources: [SOURCES.inertia, SOURCES.regularity, SOURCES.duration],
  },
  {
    slug: "coffee",
    icon: ICONS.coffee,
    title: t("Кофе и алкоголь"),
    about: t("Когда последняя чашка и почему так рано"),
    steps: [
      {
        title: t("Последний кофе — за 9 часов до сна"),
        text: t(
          "Столько нужно, чтобы обычная чашка не укоротила ночь. Ложишься в 23:30 — последняя в 14:30.",
        ),
      },
      {
        title: t("Уснул после кофе — ещё не значит выспался"),
        text: t("В среднем кофеин отнимает 45 минут сна и часть глубокого."),
      },
      {
        title: t("Энергетики и предтреники — раньше"),
        text: t("В них кофеина больше: порции около 217 мг нужно больше 13 часов."),
      },
      {
        title: t("Алкоголь — за 4 часа"),
        text: t("Уснуть с ним бывает легко, но сон ночью хуже."),
      },
      {
        title: t("Проверь на себе"),
        text: t(
          "Кофеин на всех действует по-разному. Попробуй неделю без вечернего и сравни ночи.",
        ),
      },
    ],
    sources: [SOURCES.caffeine, SOURCES.hygiene],
  },
  {
    slug: "naps",
    icon: ICONS.leaf,
    title: t("Дневной сон"),
    about: t("Когда помогает, а когда вредит"),
    steps: [
      {
        title: t("10–20 минут"),
        text: t("Лучше всего бодрят 10 минут. После 30 просыпаешься вялым."),
      },
      {
        title: t("До 15:00"),
        text: t("Или за 8 часов до отбоя. Позже — вечером не захочется спать."),
      },
      {
        title: t("Поставь будильник"),
        text: t("Без него легко проспать больше получаса и встать разбитым."),
      },
      {
        title: t("Не спится по ночам — не спи днём"),
        text: t("Дневной сон забирает сонливость, которая нужна вечером."),
      },
    ],
    sources: [SOURCES.nap, SOURCES.napTime, SOURCES.stimulus],
  },
  {
    slug: "evening",
    icon: ICONS.noScreen,
    title: t("Вечер и спальня"),
    about: t("Как подготовить себя и комнату"),
    steps: [
      {
        title: t("За час убавь свет"),
        text: t("Днём света нужно много, вечером мало. Хватит одной тёплой лампы."),
      },
      {
        title: t("Телефон — подальше от кровати"),
        text: t(
          "Дело не только в экране: ещё одно видео всегда найдётся. Будильник можно поставить на полку.",
        ),
      },
      {
        title: t("Темно и тихо"),
        text: t("Плотные шторы или маска, беруши. Температуру подбери под себя."),
      },
      {
        title: t("Выпиши дела на завтра"),
        text: t("Записанное не нужно держать в голове. Можно прямо сюда, в задачи."),
      },
      {
        title: t("Спорт поздно — проверь на себе"),
        text: t(
          "Кому-то вечерняя тренировка мешает уснуть, кому-то нет. Мешает — перенеси её на день.",
        ),
      },
    ],
    sources: [SOURCES.light, SOURCES.hygiene, SOURCES.bbti],
  },
  {
    slug: "doctor",
    icon: ICONS.sick,
    title: t("Когда идти к врачу"),
    about: t("Признаки, что одного режима мало"),
    steps: [
      {
        title: t("Не спишь 3 ночи в неделю"),
        text: t(
          "Если так уже 3 месяца, это хроническая бессонница. Её лечат: первым предлагают не таблетки, а курс КПТ-Б — работу с привычками и мыслями о сне.",
        ),
      },
      {
        title: t("Громко храпишь или задыхаешься"),
        text: t(
          "Паузы в дыхании, хрипы, сонливость днём — признаки апноэ. Спроси того, кто слышит тебя ночью.",
        ),
      },
      {
        title: t("Спишь достаточно, а сил нет"),
        text: t(
          "Если 7–9 часов сна не помогают несколько недель, причину стоит поискать с врачом.",
        ),
      },
      {
        title: t("Мешает жить"),
        text: t("Засыпаешь за рулём, на работе или из-за сна плохо на душе — не жди трёх месяцев."),
      },
    ],
    sources: [SOURCES.insomnia, SOURCES.disorders],
  },
];

const FOR_TROUBLE: Record<Trouble, string> = {
  asleep: "fall-asleep",
  night: "night-waking",
  wake: "wake-up",
  phone: "evening",
  coffee: "coffee",
};
const FOR_NOW: Partial<Record<Coach["kind"], string>> = {
  late: "fall-asleep",
  short: "late-night",
  debt: "late-night",
  drift: "fix-schedule",
  step: "fix-schedule",
};

/** Какие статьи важны сейчас: сначала по прошлым ночам, потом по ответам теста. */
export const guidesFor = (kind: Coach["kind"], troubles: Trouble[]): string[] => [
  ...new Set([FOR_NOW[kind] ?? [], troubles.map((key) => FOR_TROUBLE[key])].flat()),
];
