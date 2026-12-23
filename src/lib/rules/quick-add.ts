import { weekdayOf } from "./habit-days";
import { findLinks } from "./links";
import { DIFFICULTIES, REWARD, type Difficulty } from "./points";
import { weekStart } from "./progress";
import type { Remind, Repeat } from "./repeat";
import { MAX_DAYS_AHEAD, type Priority } from "./tasks";
import { addDays, isWeekend } from "./time";

/**
 * Умный ввод: «Купить хлеб завтра в 18:30 #дом !1» — срок, время, список и приоритет берутся из
 * текста. Русский, украинский и английский понимаем сразу все, от языка интерфейса это не зависит.
 * Новое правило — сюда, пример в components/today/quick-guide.ts: тест проверит, что он работает.
 */
export type MarkKind =
  "day" | "time" | "repeat" | "remind" | "priority" | "points" | "list" | "tag";

export interface Mark {
  from: number;
  to: number;
  kind: MarkKind;
  text: string;
}

export interface Quick {
  /** Название без узнанных слов. */
  title: string;
  marks: Mark[];
  day?: string;
  time?: string;
  repeat?: Repeat;
  remind?: Remind;
  priority?: Priority;
  difficulty?: Difficulty;
  listId?: string;
  tags: string[];
}

export interface QuickContext {
  /** День приложения и часы сейчас, «18:30». */
  today: string;
  now: string;
  /** По календарю уже следующее число, а день ещё не закрыт. */
  night?: boolean;
  lists?: { id: string; title: string; folderId?: string | null }[];
  folders?: { id: string; title: string }[];
  /** Метки, которые уже есть: у них бывают пробелы. */
  tags?: string[];
  points?: boolean;
  /** Узнанное, от которого отказались: пишется строчными. */
  ignored?: ReadonlySet<string>;
}

const START = "(^|[\\s,(\\uFFFC])";
const END = "(?=$|[\\s,.;:!?)\\uFFFC])";
/** После слова только конец текста или уже узнанное: «в 2» — время, а «в 2 магазина» — нет. */
const LAST = "(?=[\\s,.!?]*(?:$|\\uFFFC))";
const rule = (body: string, end = END) => new RegExp(`${START}(${body})${end}`, "iu");

const TO = "(?:на|до|к|ко|в|во|у|by|due|on|for)\\s+";

/** Дни недели: сами по себе, после предлога и «по понедельникам». Понедельник — первый. */
const WEEKDAYS = [
  [
    "понедельник|понеділок|monday|mon|пн",
    "понедельника|понедельнику|понеділка|понеділку",
    "понедельникам|понеділках|понеділкам|mondays",
    "щопонеділка",
  ],
  [
    "вторник|вівторок|tuesday|tue|вт",
    "вторника|вторнику|вівторка|вівторку",
    "вторникам|вівторках|вівторкам|tuesdays",
    "щовівторка",
  ],
  [
    "среду|середу|wednesday|ср",
    "среды|среде|середи|середі|wed",
    "средам|середах|середам|wednesdays",
    "щосереди",
  ],
  [
    "четверг|четвер|thursday|thu|чт",
    "четверга|четвергу|четверга|четвергу",
    "четвергам|четвергах|thursdays",
    "щочетверга",
  ],
  [
    "пятницу|п['’ʼ]?ятницю|friday|fri|пт",
    "пятницы|пятнице|п['’ʼ]?ятниці",
    "пятницам|п['’ʼ]?ятницях|п['’ʼ]?ятницям|fridays",
    "щоп['’ʼ]?ятниці",
  ],
  [
    "субботу|суботу|saturday|сб",
    "субботы|субботе|суботи|суботі|sat",
    "субботам|суботах|суботам|saturdays",
    "щосуботи",
  ],
  [
    "воскресенье|неділю|sunday|вс|нд",
    "воскресенья|воскресенью|неділі|sun",
    "воскресеньям|неділях|неділям|sundays",
    "щонеділі",
  ],
] as const;

const MONTHS = [
  "января|янв|січня|січ|january|jan",
  "февраля|фев|лютого|лют|february|feb",
  "марта|мар|березня|бер|march|mar",
  "апреля|апр|квітня|кві|april|apr",
  "мая|травня|тра|may",
  "июня|июн|червня|чер|june|jun",
  "июля|июл|липня|лип|july|jul",
  "августа|авг|серпня|сер|august|aug",
  "сентября|сен|сент|вересня|вер|september|sep|sept",
  "октября|окт|жовтня|жов|october|oct",
  "ноября|ноя|листопада|лис|november|nov",
  "декабря|дек|грудня|гру|december|dec",
];
const MONTH = `(${MONTHS.join("|")})\\.?`;
const monthOf = (word: string) =>
  MONTHS.findIndex((names) => names.split("|").includes(word.toLowerCase())) + 1;

const NEXT = "(?:следующий|следующую|следующее|наступний|наступну|наступного|наступної|next)";
const EACH = "(?:каждый|каждую|каждое|кожен|кожну|кожного|кожної|every|each)";

const pad = (value: number) => String(value).padStart(2, "0");

function dateOf(year: number, month: number, date: number): string | null {
  const value = new Date(Date.UTC(year, month - 1, date));
  return value.getUTCMonth() === month - 1 && value.getUTCDate() === date
    ? value.toISOString().slice(0, 10)
    : null;
}

/** Число без года — ближайшее вперёд. */
function nearest(today: string, month: number, date: number, year?: string): string | null {
  if (year) return dateOf(year.length === 2 ? 2000 + Number(year) : Number(year), month, date);
  const thisYear = Number(today.slice(0, 4));
  const day = dateOf(thisYear, month, date);
  return day && day >= today ? day : dateOf(thisYear + 1, month, date);
}

/** Ближайший такой день недели, не считая сегодняшнего. */
const nextWeekday = (today: string, weekday: number) =>
  addDays(today, ((weekday - weekdayOf(today) + 6) % 7) + 1);

function addMonths(day: string, count: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + count, Math.min(date, last)))
    .toISOString()
    .slice(0, 10);
}

/** Ближайшее такое число месяца: «каждое 5 число». */
function nextDate(today: string, date: number): string {
  const month = today.slice(0, 7);
  const [year, number] = month.split("-").map(Number);
  const inMonth = (shift: number) => {
    const last = new Date(Date.UTC(year, number + shift, 0)).getUTCDate();
    return dateOf(
      new Date(Date.UTC(year, number - 1 + shift, 1)).getUTCFullYear(),
      ((number - 1 + shift) % 12) + 1,
      Math.min(date, last),
    )!;
  };
  return inMonth(0) >= today ? inMonth(0) : inMonth(1);
}

type Found = Partial<Omit<Quick, "title" | "marks" | "tags">>;
/** В match: знак перед словом, само слово и группы правила по порядку. */
type Rule = [MarkKind, RegExp, (match: string[], context: QuickContext) => Found | null];

const COUNT: Record<string, number> = { "": 1, a: 1, an: 1, one: 1 };
const countOf = (text = "") => COUNT[text.trim().toLowerCase()] ?? Number(text);
const clock = (hours: number, minutes = 0): Found | null =>
  hours < 24 && minutes < 60 ? { time: `${pad(hours)}:${pad(minutes)}` } : null;

/** Порядок важен: длинное раньше короткого, повтор раньше дня недели, дата раньше времени. */
const RULES: Rule[] = [
  [
    "repeat",
    rule("каждый день|ежедневно|щодня|щоденно|кожен день|кожного дня|every ?day|each day"),
    () => ({ repeat: "daily" }),
  ],
  [
    "repeat",
    rule("(?:каждый будний день|по будням|в будни|по буднях|щобудня|every weekday|on weekdays)"),
    ({}, { today }) => {
      let day = today;
      while (isWeekend(day)) day = addDays(day, 1);
      return { repeat: "weekdays", day };
    },
  ],
  [
    "repeat",
    rule(
      "каждую неделю|еженедельно|раз в неделю|щотижня|кожного тижня|кожен тиждень|раз на тиждень|every week",
    ),
    () => ({ repeat: "weekly" }),
  ],
  [
    "repeat",
    rule(
      "каждый месяц|ежемесячно|раз в месяц|щомісяця|кожного місяця|кожен місяць|раз на місяць|every month",
    ),
    () => ({ repeat: "monthly" }),
  ],
  // «Weekly report» — название, а «Report weekly» — повтор.
  [
    "repeat",
    rule("daily|weekly|monthly", LAST),
    ([, word]) => ({ repeat: word.toLowerCase() as Repeat }),
  ],
  [
    "repeat",
    rule(
      "(?:каждое|кожного|every)\\s+(\\d{1,2})(?:-?(?:е|го|st|nd|rd|th))?(?:\\s+(?:число|числа))?",
    ),
    ([, , date], { today }) =>
      Number(date) >= 1 && Number(date) <= 31
        ? { repeat: "monthly", day: nextDate(today, Number(date)) }
        : null,
  ],
  ...WEEKDAYS.map(([bare, forms, many, each], index): Rule => [
    "repeat",
    rule(`${EACH}\\s+(?:${bare}|${forms})|(?:по|on)\\s+(?:${many})|${each}`),
    (_, { today }) => ({
      repeat: "weekly",
      day: weekdayOf(today) === index + 1 ? today : nextWeekday(today, index + 1),
    }),
  ]),

  [
    "remind",
    rule(
      "(?:напомнить|напомни|нагадати|нагадай)\\s+за\\s+(?:(5|10|15|30)\\s*(?:минут|мин|хвилин|хв)|(час|годину)|(день))|remind(?:\\s+me)?\\s+(?:(5|10|15|30)\\s*(?:minutes|min|m)|(?:an|1)\\s+(hour)|(?:a|1)\\s+(day))\\s+before",
    ),
    ([, , ruMin, ruHour, ruDay, enMin, enHour, enDay]) => {
      if (ruHour || enHour) return { remind: 60 };
      if (ruDay || enDay) return { remind: 1440 };
      const minutes = Number(ruMin ?? enMin);
      // Напоминания за 10 минут нет: берём ближайшее раньше.
      return { remind: (minutes === 10 ? 15 : minutes) as Remind };
    },
  ],

  [
    "time",
    rule(
      "(?:через|in)\\s+(\\d{1,3}\\s+|an?\\s+)?(минуту|минуты|минут|мин|хвилину|хвилини|хвилин|хв|minutes?|min|часа|часов|час|годину|години|годин|hours?)",
    ),
    ([, , count, unit], { today, now, night }) => {
      const minutes = countOf(count) * (/^(час|годин|hour)/i.test(unit) ? 60 : 1);
      const [hours, start] = now.split(":").map(Number);
      const at = hours * 60 + start + minutes;
      const shift = Math.floor(at / 1440) + (night ? 1 : 0);
      return {
        ...clock(Math.floor((at % 1440) / 60), at % 60),
        day: addDays(today, shift),
        remind: 0,
      };
    },
  ],

  [
    "day",
    rule(`(?:${TO})?(?:послезавтра|післязавтра|day after tomorrow|the day after tomorrow)`),
    (_, { today }) => ({ day: addDays(today, 2) }),
  ],
  [
    "day",
    rule(`(?:${TO})?(?:завтра|tomorrow|tmrw|tmr)`),
    (_, { today }) => ({ day: addDays(today, 1) }),
  ],
  ["day", rule(`(?:${TO})?(?:сегодня|сьогодні|today)`), (_, { today }) => ({ day: today })],
  [
    "day",
    rule(
      "(?:через|in)\\s+(\\d{1,3}\\s+|a\\s+)?(день|дня|дней|дні|днів|days?|неделю|недели|недель|тиждень|тижні|тижнів|weeks?|месяц|месяца|месяцев|місяць|місяці|місяців|months?)",
    ),
    ([, , count, unit], { today }) => {
      // «Через день» — это через раз, а не завтра.
      if (!count && /^(день)$/i.test(unit)) return null;
      const amount = countOf(count);
      if (/^(нед|тиж|week)/i.test(unit)) return { day: addDays(today, amount * 7) };
      if (/^(мес|міс|month)/i.test(unit)) return { day: addMonths(today, amount) };
      return { day: addDays(today, amount) };
    },
  ],
  [
    "day",
    rule("на следующей неделе|на наступному тижні|наступного тижня|next week"),
    (_, { today }) => ({ day: addDays(weekStart(today), 7) }),
  ],
  [
    "day",
    rule("в следующем месяце|наступного місяця|next month"),
    (_, { today }) => ({ day: `${addMonths(today, 1).slice(0, 7)}-01` }),
  ],
  [
    "day",
    rule(
      "(?:в|до|к)\\s+конц[еуа]\\s+месяца|(?:в|у|до)\\s+кін(?:ці|ця)\\s+місяця|(?:by\\s+|at\\s+)?(?:the\\s+)?end of (?:the\\s+)?month",
    ),
    (_, { today }) => ({ day: addDays(`${addMonths(today, 1).slice(0, 7)}-01`, -1) }),
  ],
  [
    "day",
    rule("на выходных|в выходные|на вихідних|у вихідні|this weekend|on the weekend|at the weekend"),
    (_, { today }) => ({ day: isWeekend(today) ? today : nextWeekday(today, 6) }),
  ],
  ...WEEKDAYS.map(([bare, forms], index): Rule => [
    "day",
    rule(`(?:(?:в|во|у|на|on)\\s+)?${NEXT}\\s+(?:${bare}|${forms})`),
    (_, { today }) => ({ day: addDays(weekStart(today), 7 + index) }),
  ]),
  ...WEEKDAYS.map(([bare, forms], index): Rule => [
    "day",
    rule(`(?:${TO})(?:${bare}|${forms})|(?:${bare})`),
    (_, { today }) => ({ day: nextWeekday(today, index + 1) }),
  ]),
  [
    "day",
    rule(`(?:${TO})?(\\d{1,2})(?:-?(?:го|е|st|nd|rd|th))?\\s+(?:of\\s+)?${MONTH}(?:\\s+(\\d{4}))?`),
    ([, , date, month, year], { today }) => {
      const day = nearest(today, monthOf(month), Number(date), year);
      return day ? { day } : null;
    },
  ],
  [
    "day",
    rule(`(?:${TO})?${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`),
    ([, , month, date, year], { today }) => {
      const day = nearest(today, monthOf(month), Number(date), year);
      return day ? { day } : null;
    },
  ],
  [
    "day",
    rule(`(?:${TO})?(\\d{4})-(\\d{2})-(\\d{2})`),
    ([, , year, month, date]) => {
      const day = dateOf(Number(year), Number(month), Number(date));
      return day ? { day } : null;
    },
  ],
  [
    "day",
    rule(`(?:${TO})?(\\d{1,2})\\.(\\d{2})(?:\\.(\\d{4}|\\d{2}))?`),
    ([, , date, month, year], { today }) => {
      const day = nearest(today, Number(month), Number(date), year);
      return day ? { day } : null;
    },
  ],

  [
    "time",
    rule(
      "(?:(?:в|о|об|до|к|at|by)\\s+)?(\\d{1,2})(?::([0-5]\\d))?\\s*(утра|ранку|дня|вечера|вечора|ночи|ночі|am|pm)",
    ),
    ([, , hours, minutes, part]) => {
      const hour = Number(hours);
      if (hour < 1 || hour > 12) return null;
      const late = /^(дня|вечера|вечора|pm)$/i.test(part);
      return clock((hour % 12) + (late ? 12 : 0), Number(minutes ?? 0));
    },
  ],
  [
    "time",
    rule("(?:(?:в|о|об|до|к|at|by)\\s+)?([01]?\\d|2[0-3]):([0-5]\\d)"),
    ([, , hours, minutes]) => clock(Number(hours), Number(minutes)),
  ],
  [
    "time",
    rule("(?:в|о|об|at)\\s+([01]?\\d|2[0-3])\\s+(?:часов|часа|час|годині|o['’]clock)"),
    ([, , hours]) => clock(Number(hours)),
  ],
  ["time", rule("(?:в|о|об|at)\\s+([01]?\\d|2[0-3])", LAST), ([, , hours]) => clock(Number(hours))],
  ["time", rule("утром|вранці|зранку|in the morning|this morning"), () => clock(9)],
  ["time", rule("в обед|в полдень|в обід|опівдні|at noon"), () => clock(12)],
  ["time", rule("днём|днем|вдень|in the afternoon|this afternoon"), () => clock(15)],
  ["time", rule("вечером|ввечері|увечері|in the evening|this evening|tonight"), () => clock(19)],

  [
    "priority",
    rule("(?:!|p|п)([1-3])"),
    ([, , level]) => ({ priority: (4 - Number(level)) as Priority }),
  ],
  ["priority", rule("!{2,3}"), ([, signs]) => ({ priority: signs.length as Priority })],
  [
    "points",
    rule("\\*(0|2|5|10|20)"),
    ([, , points], { points: on }) => {
      const difficulty = DIFFICULTIES.find((item) => String(REWARD[item].bonus) === points);
      return on ? { difficulty } : null;
    },
  ],
];

const GAP = "\uFFFC";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Список, папка или метка после знака. Названия бывают из нескольких слов: берём самое длинное. */
function readPlace(text: string, at: number, context: QuickContext) {
  const sign = text[at];
  const rest = text.slice(at + 1);
  const starts = (title: string) =>
    same(rest.slice(0, title.length), title) &&
    /^($|[\s,.;:!?)\uFFFC])/.test(rest.slice(title.length));
  const longest = <T extends { title: string }>(items: T[] = []) =>
    items
      .filter(({ title }) => title && starts(title))
      .toSorted((a, b) => b.title.length - a.title.length)[0];
  if (sign !== "@") {
    const list = longest(context.lists);
    if (list) return { length: list.title.length, listId: list.id };
    // Задачи лежат в списках, поэтому папка — это её первый список.
    const folder = longest(context.folders);
    const first = folder && context.lists?.find(({ folderId }) => folderId === folder.id);
    if (first) return { length: folder.title.length, listId: first.id };
    if (sign === "~") return null;
  }
  const known = longest(context.tags?.map((title) => ({ title })));
  if (known) return { length: known.title.length, tag: known.title };
  const word = /^[\p{L}\p{N}_-]+/u.exec(rest)?.[0];
  // «#5» — номер, а не метка.
  return word && /\p{L}/u.test(word) && word.length <= 30
    ? { length: word.length, tag: word }
    : null;
}

export function parseQuick(text: string, context: QuickContext): Quick {
  const ignored = context.ignored ?? new Set<string>();
  const quick: Quick = { title: text.replace(/\s+/g, " ").trim(), marks: [], tags: [] };
  let rest = text;
  const hide = (from: number, to: number) => {
    rest = rest.slice(0, from) + GAP.repeat(to - from) + rest.slice(to);
  };
  // Внутри адреса ничего не ищем, но и концом текста он не считается.
  for (const { from, to } of findLinks(text)) {
    rest = rest.slice(0, from) + "x".repeat(to - from) + rest.slice(to);
  }
  /** false — от этого слова отказались: оно остаётся в названии. */
  const mark = (kind: MarkKind, from: number, to: number) => {
    const word = text.slice(from, to);
    if (ignored.has(word.toLowerCase())) {
      rest = rest.slice(0, from) + "x".repeat(to - from) + rest.slice(to);
      return false;
    }
    hide(from, to);
    quick.marks.push({ from, to, kind, text: word });
    return true;
  };

  for (const match of rest.matchAll(/(^|\s)[#@~](?=\S)/g)) {
    const from = match.index + match[1].length;
    if (rest[from] === GAP) continue;
    const place = readPlace(text, from, context);
    if (!place) continue;
    const isList = "listId" in place;
    if (!mark(isList ? "list" : "tag", from, from + 1 + place.length)) continue;
    if (place.listId) quick.listId = place.listId;
    else if (place.tag && !quick.tags.some((tag) => same(tag, place.tag!))) {
      quick.tags.push(place.tag);
    }
  }

  // «В 9» перед датой узнаётся, только когда дата уже спрятана, поэтому правил два прохода.
  for (let pass = 0; pass < 2; pass += 1) {
    for (const [kind, pattern, read] of RULES) {
      const match = pattern.exec(rest);
      if (!match) continue;
      const found = read(match.slice(1), context);
      if (!found) continue;
      if (found.day && found.day > addDays(context.today, MAX_DAYS_AHEAD)) continue;
      // Каждое берём один раз: второе число в тексте — уже часть названия.
      const own = kind === "points" ? "difficulty" : (kind as keyof Found);
      if (quick[own] !== undefined) continue;
      if (kind === "day" && quick.day !== undefined) continue;
      const from = match.index + match[1].length;
      if (!mark(kind, from, from + match[2].length)) continue;
      const { day, remind, ...others } = found;
      Object.assign(quick, others);
      if (day !== undefined) quick.day ??= day;
      if (remind !== undefined) quick.remind ??= remind;
    }
  }

  // Время без дня: сегодня, а если оно уже прошло — завтра. Ночью «сегодня» по календарю уже завтра.
  if (quick.time && !quick.day && !quick.repeat) {
    const later = context.night || quick.time <= context.now;
    quick.day = addDays(context.today, later ? 1 : 0);
  }
  if (quick.repeat && !quick.day) quick.day = context.today;
  // Напоминание без времени некуда поставить.
  if (!quick.time) delete quick.remind;

  quick.marks.sort((a, b) => a.from - b.from);
  const title = cutMarks(text, quick.marks);
  // Весь текст из одних слов-команд: значит, это и есть название.
  if (!title) return { title: quick.title, marks: [], tags: [] };
  quick.title = title;
  return quick;
}

/** Текст без отмеченных слов. */
export function cutMarks(text: string, marks: Pick<Mark, "from" | "to">[]): string {
  let left = text;
  for (const { from, to } of marks.toSorted((a, b) => b.from - a.from)) {
    left = `${left.slice(0, from)} ${left.slice(to)}`;
  }
  return left
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?)])/g, "$1")
    .replace(/^[\s,;:]+|[\s,;:]+$/g, "");
}
