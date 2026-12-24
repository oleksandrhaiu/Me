import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import {
  AGES,
  minutesBetween,
  MORNINGS,
  shiftTime,
  type Age,
  type Morning,
  type Night,
  type SleepSchedule,
  type SleepTimes,
} from "./schedule";
import { MIN_SLEEP, NIGHT_END } from "./sleep";
import { addDays, isWeekend, zonedInstant } from "./time";

/**
 * Подбор режима и совет на сегодня. Опора:
 * — норма сна по возрасту: National Sleep Foundation, AASM;
 * — потребность — среднее за неделю, середина сна с поправкой на досып в выходные (MSFsc): анкета MCTQ;
 * — режим сдвигаем понемногу, подъём держим: быстрее часы внутри не успевают;
 * — после короткой ночи досыпаем до часа, а не до обеда: консенсус NSF о регулярности, 2023;
 * — кофе не позже чем за 9 часов: метаанализ Gardiner, 2023.
 */
const DAY = 1440;
const MINUTE = 60_000;
/** За одну удачную ночь график сдвигается на столько. */
export const STEP = 15;
/** Окно отметки — час в обе стороны, поэтому отбой не позже часа до закрытия дня. */
const MARGIN = 60;
/** Столько минут после отметки засыпает тот, кто не говорил, что засыпает дольше. */
const USUAL_LATENCY = 10;
const WEEKEND_SHIFT = 60;
/** Сон скачет: первый отбой не позже цели больше чем на столько, иначе с твёрдым подъёмом не выспаться. */
const UNEVEN_LATE = 90;
/** Сколько можно доспать утром, не сбивая режим и не выпадая из окна отметки. */
const SLEEP_IN = 45;
const COFFEE_BEFORE = 9 * 60;
const NAP_BEFORE = 8 * 60;
const DIM_BEFORE = 60;

export const TROUBLES = ["asleep", "night", "wake", "phone", "coffee"] as const;
export type Trouble = (typeof TROUBLES)[number];

export interface SleepAnswers {
  age: Age;
  /** Когда нужно быть на работе или учёбе. null — твёрдого времени нет. */
  work: string | null;
  /** Сборы и дорога, минут. */
  prepare: number;
  /** Во сколько хочется вставать. */
  wake: string;
  weekday: SleepTimes;
  /** Выходной без будильника. */
  free: SleepTimes;
  /**
   * Сон скачет: самое раннее и самое позднее время, когда человек засыпает. Тогда weekday и free
   * не спрашиваем и не считаем. null — сон обычно в одно время.
   */
  uneven: { from: string; to: string } | null;
  /** За сколько засыпает, минут. */
  latency: number;
  feel: Morning;
  troubles: Trouble[];
}

/** Что хранится в settings.sleep_plan. */
export interface SleepPlan {
  answers: SleepAnswers | null;
  /** График, к которому идём. null — уже пришли. */
  target: Pick<SleepSchedule, "weekday" | "weekend"> | null;
}

/** Через сколько минут после отбоя начинается сон. «Быстро» в тесте — те же десять минут. */
export const fallAsleep = (answers: SleepAnswers | null): number =>
  answers && answers.latency > STEP ? answers.latency : USUAL_LATENCY;

const round = (minutes: number) => Math.round(minutes / STEP) * STEP;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** На сколько минут a позже b по кругу суток: от −719 до 720. */
export function clockDiff(a: string, b: string): number {
  const minutes = minutesBetween(b, a);
  return minutes > DAY / 2 ? minutes - DAY : minutes;
}

/** Отбой, который ещё помещается в день. Утренний отбой тоже становится самым поздним. */
function fitBed(bed: string, closeTime: string): string {
  const since = minutesBetween(closeTime, bed);
  return since > DAY - MARGIN || since < minutesBetween(closeTime, "12:00")
    ? shiftTime(closeTime, -MARGIN)
    : bed;
}

const shiftBoth = ({ bed, wake }: SleepTimes, minutes: number, closeTime: string): SleepTimes => ({
  bed: fitBed(shiftTime(bed, minutes), closeTime),
  wake: shiftTime(wake, minutes),
});

export interface BuiltPlan {
  /** График на сегодня: первый шаг к цели или сама цель. */
  schedule: SleepSchedule;
  target: SleepPlan["target"];
  final: SleepTimes;
  nights: number;
  /** Во сколько самое позднее вставать, чтобы успеть. */
  wakeBy: string | null;
  /** Середина сна в свободные дни без учёта досыпа: биологические часы. */
  midSleep: string;
  /** null — сон скачет, и судить не по чему. */
  chronotype: "early" | "middle" | "late" | null;
  /** На сколько расходится сон в будни и выходные. */
  jetlag: number;
}

export const wakeBy = ({ work, prepare }: Pick<SleepAnswers, "work" | "prepare">) =>
  work === null ? null : shiftTime(work, -prepare);

/**
 * Обычного сна нет, и среднее ничего не скажет: берём середину нормы возраста. Подъём сразу
 * твёрдый и одинаковый каждый день, с него режим и выравнивается, а отбой подтягиваем шагами.
 */
function buildUneven(
  { age, feel, latency }: SleepAnswers,
  { from, to }: { from: string; to: string },
  wake: string,
  must: string | null,
  closeTime: string,
): BuiltPlan {
  const spread = minutesBetween(from, to);
  if (spread > DAY / 2) throw new RuleError(t("Проверь, во сколько ложишься и встаёшь"), 422);
  const [min, max] = AGES[age].range;
  const goalMinutes = clamp(round((min + max) / 2 + MORNINGS[feel].extra), min, max);
  const final = {
    bed: fitBed(shiftTime(wake, -goalMinutes - latency), closeTime),
    wake,
  };
  const late = clockDiff(shiftTime(from, Math.round(spread / 2)), final.bed);
  const start = {
    bed: fitBed(shiftTime(final.bed, round(clamp(late, 0, UNEVEN_LATE))), closeTime),
    wake,
  };
  const target = { weekday: final, weekend: final };
  const schedule = { weekday: start, weekend: start, goalMinutes };
  const nights = nightsLeft(schedule, target);
  return {
    schedule,
    target: nights > 0 ? target : null,
    final,
    nights,
    wakeBy: must,
    midSleep: shiftTime(final.bed, latency + Math.round(goalMinutes / 2)),
    chronotype: null,
    jetlag: 0,
  };
}

export function buildPlan(answers: SleepAnswers, closeTime = NIGHT_END): BuiltPlan {
  const must = wakeBy(answers);
  const wake = must !== null && clockDiff(answers.wake, must) > 0 ? must : answers.wake;
  if (answers.uneven) return buildUneven(answers, answers.uneven, wake, must, closeTime);

  const { age, weekday, free, latency, feel } = answers;
  const asleep = ({ bed, wake }: SleepTimes) => minutesBetween(bed, wake) - latency;
  const [onWork, onFree] = [asleep(weekday), asleep(free)];
  if (Math.min(onWork, onFree) < 120 || Math.max(onWork, onFree) > 14 * 60) {
    throw new RuleError(t("Проверь, во сколько ложишься и встаёшь"), 422);
  }
  const week = (onWork * 5 + onFree * 2) / 7;
  const [min, max] = AGES[age].range;
  const goalMinutes = clamp(round(week + MORNINGS[feel].extra), min, max);

  const final = {
    bed: fitBed(shiftTime(wake, -goalMinutes - latency), closeTime),
    wake,
  };

  // Лечь позже обычного легко, раньше — нет: к раннему времени идём шагами.
  const usualWake = must !== null && clockDiff(weekday.wake, must) > 0 ? must : weekday.wake;
  const first = (now: string, goal: string) =>
    clockDiff(now, goal) > STEP ? shiftTime(now, -STEP) : goal;
  const start = {
    bed: first(fitBed(weekday.bed, closeTime), final.bed),
    wake: first(usualWake, final.wake),
  };
  // Без твёрдого времени выходные ничем не отличаются: ровный режим лучше.
  const later = must === null ? 0 : WEEKEND_SHIFT;
  const target = {
    weekday: final,
    weekend: shiftBoth(final, later, closeTime),
  };
  const schedule = {
    weekday: start,
    weekend: shiftBoth(start, later, closeTime),
    goalMinutes,
  };
  const nights = nightsLeft(schedule, target);

  const middle = (times: SleepTimes) =>
    shiftTime(times.bed, latency + Math.round(asleep(times) / 2));
  // Досып в выходные сдвигает середину сна позже, половину его убираем.
  const midSleep = shiftTime(middle(free), -Math.round(Math.max(0, onFree - week) / 2));
  const mid = clockDiff(midSleep, "00:00");
  return {
    schedule,
    target: nights > 0 ? target : null,
    final,
    nights,
    wakeBy: must,
    midSleep: shiftTime("00:00", round(mid)),
    chronotype: mid < 210 ? "early" : mid > 300 ? "late" : "middle",
    jetlag: Math.abs(clockDiff(middle(free), middle(weekday))),
  };
}

type Days = NonNullable<SleepPlan["target"]>;
const PLACES = (["weekday", "weekend"] as const).flatMap((day) =>
  (["bed", "wake"] as const).map((kind) => [day, kind] as const),
);

/** Сколько удачных ночей осталось до цели. */
export const nightsLeft = (now: Days, target: Days) =>
  Math.ceil(
    Math.max(
      ...PLACES.map(([day, kind]) => Math.abs(clockDiff(now[day][kind], target[day][kind]))),
    ) / STEP,
  );

/** Один шаг к цели. target: null — дошли. */
export function stepSchedule(
  schedule: SleepSchedule,
  target: Days,
): { schedule: SleepSchedule; target: SleepPlan["target"] } {
  const next = {
    ...schedule,
    weekday: { ...schedule.weekday },
    weekend: { ...schedule.weekend },
  };
  for (const [day, kind] of PLACES) {
    const left = clockDiff(target[day][kind], schedule[day][kind]);
    next[day][kind] = shiftTime(schedule[day][kind], clamp(left, -STEP, STEP));
  }
  return {
    schedule: next,
    target: nightsLeft(next, target) > 0 ? target : null,
  };
}

/** Сколько опоздания прощаем: ночь засчитана, но если лёг заметно позже, сдвигать график рано. */
const STEP_TOLERANCE = 20;
export const readyForStep = (bed: string, planned: string) =>
  clockDiff(bed, planned) <= STEP_TOLERANCE;

export const MAX_REALIGN = 240;

/**
 * Режим уехал: начинаем с того времени, когда человек ложится на самом деле, и шагами
 * возвращаемся. Подъём остаётся на месте.
 */
export function realign(
  schedule: SleepSchedule,
  target: SleepPlan["target"],
  late: number,
  closeTime = NIGHT_END,
): { schedule: SleepSchedule; target: Days } {
  const move = (times: SleepTimes) => ({
    ...times,
    bed: fitBed(shiftTime(times.bed, late), closeTime),
  });
  return {
    schedule: {
      ...schedule,
      weekday: move(schedule.weekday),
      weekend: move(schedule.weekend),
    },
    target: target ?? { weekday: schedule.weekday, weekend: schedule.weekend },
  };
}

// --- совет на сегодня ---------------------------------------------------------

const RECENT = 7;
const SHORT = 45;
const BIG_DEBT = 90;

const isFull = (night: Night): night is Night & { bed: string; wake: string; minutes: number } =>
  Boolean(night.bed && night.wake) && night.minutes !== null;

/** Недосып за последнюю неделю: копится короткими ночами, длинные его гасят. */
export function sleepDebt(nights: Night[], goalMinutes: number): number {
  return nights
    .filter(isFull)
    .toSorted((a, b) => (a.day < b.day ? -1 : 1))
    .reduce((debt, { minutes }) => Math.max(0, debt + goalMinutes - minutes), 0);
}

export interface Coach {
  /**
   * asleep — отбой отмечен; late — уже пора спать, а человек не лёг; drift — режим уехал;
   * short — прошлая ночь короткая; debt — недосып за неделю; step — идём к цели; steady — всё ровно;
   * empty — отметок ещё нет.
   */
  kind: "asleep" | "late" | "drift" | "short" | "debt" | "step" | "steady" | "empty";
  /** Когда лечь сегодня и когда встать. */
  bedAt: Date;
  wakeAt: Date;
  /** На сколько раньше графика лечь. */
  early: number;
  /** Сколько успеет поспать, если ляжет сейчас (late) или вовремя. */
  sleep: number;
  /** До какого времени можно доспать. */
  sleepIn: Date | null;
  /**
   * Лёг под утро, и подъём по графику почти не оставил бы сна: столько минут вышло бы. work — подъём
   * всё равно по нему, иначе не успеть на работу. null — обычная ночь.
   */
  rescue: { minutes: number; work: boolean } | null;
  /** Насколько режим уехал. */
  drift: number;
  debt: number;
  last: { bed: string; minutes: number } | null;
  plan: { key: "nap" | "coffee" | "dim" | "bed" | "wake"; at: Date }[];
}

/**
 * Подъём, если лечь в это время. Обычно по графику. Но если даже с досыпом выйдет меньше
 * MIN_SLEEP, важнее поспать: часы внутри одна такая ночь не собьёт, а день без сна опасен.
 */
export function morningAfter({
  bed,
  night,
  schedule,
  answers,
  timeZone,
}: {
  bed: Date;
  /** Утро этой ночи. */
  night: string;
  schedule: SleepSchedule;
  answers: SleepAnswers | null;
  timeZone: string;
}): Pick<Coach, "wakeAt" | "sleep" | "sleepIn" | "rescue"> {
  const shift = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);
  const times = isWeekend(night) ? schedule.weekend : schedule.weekday;
  const wakeAt = zonedInstant(night, times.wake, timeZone);
  const asleepAt = shift(bed, fallAsleep(answers));
  const slept = (at: Date) => Math.max(0, Math.round((at.getTime() - asleepAt.getTime()) / MINUTE));
  const minutes = slept(wakeAt);
  if (slept(shift(wakeAt, SLEEP_IN)) >= MIN_SLEEP) {
    const sleepIn = minutes < schedule.goalMinutes - SHORT ? shift(wakeAt, SLEEP_IN) : null;
    return { wakeAt, sleep: minutes, sleepIn, rescue: null };
  }
  const five = 5 * MINUTE;
  const enough = new Date(Math.ceil(shift(asleepAt, MIN_SLEEP).getTime() / five) * five);
  const sleepIn = shift(enough, MARGIN);
  const must = answers && !isWeekend(night) ? wakeBy(answers) : null;
  const leave = must === null ? null : zonedInstant(night, must, timeZone);
  if (leave && leave < enough && slept(leave) > 0) {
    return { wakeAt: leave, sleep: slept(leave), sleepIn, rescue: { minutes, work: true } };
  }
  return { wakeAt: enough, sleep: slept(enough), sleepIn, rescue: { minutes, work: false } };
}

export function sleepCoach({
  nights,
  schedule,
  target,
  answers,
  today,
  night,
  bedMarked,
  now,
  timeZone,
}: {
  nights: Night[];
  schedule: SleepSchedule;
  target: SleepPlan["target"];
  answers: SleepAnswers | null;
  today: string;
  /** Утро ближайшей ночи. */
  night: string;
  /** Когда отмечен отбой этой ночи. */
  bedMarked: Date | null;
  now: Date;
  timeZone: string;
}): Coach {
  const timesOf = (day: string) => (isWeekend(day) ? schedule.weekend : schedule.weekday);
  const latency = fallAsleep(answers);
  const troubled = answers?.troubles.includes("asleep") ?? false;
  const goal = schedule.goalMinutes;
  const shift = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

  const times = timesOf(night);
  const wakeAt = zonedInstant(night, times.wake, timeZone);
  const planned = shift(wakeAt, -minutesBetween(times.bed, times.wake));

  const recent = nights
    .filter(isFull)
    .filter(({ day }) => day > addDays(today, -RECENT))
    .toSorted((a, b) => (a.day < b.day ? 1 : -1));
  const last = recent.find(({ day }) => day === today) ?? null;
  const debt = sleepDebt(recent, goal);
  const short = last ? goal - last.minutes : 0;

  // Режим уехал, если поздних ночей большинство и их не меньше трёх. Одна поздняя ночь часы не сдвигает.
  const lateBy = recent
    .slice(0, 5)
    .map(({ day, bed }) => clockDiff(bed, timesOf(day).bed))
    .toSorted((a, b) => a - b);
  const lateNights = lateBy.filter((minutes) => minutes >= SHORT).length;
  const drift =
    lateNights >= 3 && lateNights * 2 > lateBy.length
      ? Math.min(MAX_REALIGN, round(lateBy[Math.floor(lateBy.length / 2)]))
      : 0;

  const base = {
    wakeAt,
    debt,
    drift,
    last: last && { bed: last.bed, minutes: last.minutes },
    sleepIn: null,
    rescue: null,
  };
  const morning = (bed: Date) => morningAfter({ bed, night, schedule, answers, timeZone });
  if (bedMarked) {
    const rest = morning(bedMarked);
    const plan = now < rest.wakeAt ? [{ key: "wake" as const, at: rest.wakeAt }] : [];
    return { ...base, ...rest, kind: "asleep", bedAt: bedMarked, early: 0, plan };
  }
  if (now > shift(planned, STEP) && now < shift(wakeAt, -MARGIN)) {
    const rest = morning(now);
    return {
      ...base,
      ...rest,
      kind: "late",
      bedAt: now,
      early: 0,
      plan: [{ key: "wake", at: rest.wakeAt }],
    };
  }

  const kind =
    drift > 0
      ? "drift"
      : short >= SHORT
        ? "short"
        : debt >= BIG_DEBT
          ? "debt"
          : target
            ? "step"
            : recent.length === 0
              ? "empty"
              : "steady";
  // Доспал утром намного позже подъёма: раньше графика уже не уснуть, и днём спать не стоит.
  const sleptIn = last !== null && clockDiff(last.wake, timesOf(today).wake) > MARGIN;
  // Кто долго засыпает, раньше не уснёт: лишнее время в кровати только мешает.
  const wanted =
    troubled || sleptIn || (kind !== "short" && kind !== "debt")
      ? 0
      : clamp(round(kind === "short" ? short / 2 : debt / 4), STEP, 60);
  const early = now < shift(planned, -wanted) ? wanted : 0;
  const bedAt = shift(planned, -early);

  const nap = new Date(
    Math.min(zonedInstant(today, "15:00", timeZone).getTime(), shift(bedAt, -NAP_BEFORE).getTime()),
  );
  const plan: Coach["plan"] = [
    ...(kind === "short" && !troubled && !sleptIn ? [{ key: "nap" as const, at: nap }] : []),
    { key: "coffee" as const, at: shift(bedAt, -COFFEE_BEFORE) },
    { key: "dim" as const, at: shift(bedAt, -DIM_BEFORE) },
    { key: "bed" as const, at: bedAt },
    { key: "wake" as const, at: wakeAt },
  ];
  return {
    ...base,
    kind,
    bedAt,
    early,
    sleep: Math.round((wakeAt.getTime() - bedAt.getTime()) / MINUTE) - latency,
    plan: plan.filter(({ at }) => at > now).toSorted((a, b) => a.at.getTime() - b.at.getTime()),
  };
}

// --- чтение -------------------------------------------------------------------

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseAnswers(value: unknown): SleepAnswers {
  const invalid = () => new RuleError(t("Неверный запрос"), 400);
  if (typeof value !== "object" || value === null) throw invalid();
  const body = value as Record<string, unknown>;
  const clock = (item: unknown): string => {
    if (typeof item !== "string" || !CLOCK.test(item)) {
      throw new RuleError(t("Укажи время отбоя и подъёма"), 422);
    }
    return item;
  };
  const times = (item: unknown): SleepTimes => {
    const { bed, wake } = (item ?? {}) as Record<string, unknown>;
    return { bed: clock(bed), wake: clock(wake) };
  };
  const minutes = (item: unknown, max: number): number => {
    if (!Number.isInteger(item) || (item as number) < 0 || (item as number) > max) throw invalid();
    return item as number;
  };
  if (typeof body.age !== "string" || !Object.hasOwn(AGES, body.age)) throw invalid();
  if (typeof body.feel !== "string" || !Object.hasOwn(MORNINGS, body.feel)) throw invalid();
  if (!Array.isArray(body.troubles)) throw invalid();
  const uneven = (body.uneven ?? null) as Record<string, unknown> | null;
  const troubles = body.troubles;
  return {
    age: body.age as Age,
    work: body.work === null ? null : clock(body.work),
    prepare: minutes(body.prepare, 240),
    wake: clock(body.wake),
    weekday: times(body.weekday),
    free: times(body.free),
    uneven: uneven && { from: clock(uneven.from), to: clock(uneven.to) },
    latency: minutes(body.latency, 60),
    feel: body.feel as Morning,
    troubles: TROUBLES.filter((key) => troubles.includes(key)),
  };
}

/** План из базы. Испорченный или пустой — значит, плана нет. */
export function readPlan(value: unknown): SleepPlan {
  const { answers, target } = (value ?? {}) as Record<string, unknown>;
  const attempt = <T>(read: () => T): T | null => {
    try {
      return read();
    } catch {
      return null;
    }
  };
  const days = (target ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const valid = PLACES.every(([day, kind]) => CLOCK.test(String(days[day]?.[kind])));
  return {
    answers: attempt(() => parseAnswers(answers)),
    target: valid ? (target as Days) : null,
  };
}
