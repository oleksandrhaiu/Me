export const MOTIVES = {
  rest: "Отдохнуть",
  friends: "Побыть с друзьями",
  fun: "Интересно само по себе",
  boredom: "Скучно",
  escape: "Уйти от проблем",
  habit: "Рука сама потянулась",
} as const;
export type Motive = keyof typeof MOTIVES;

export const URGE_ACTIONS = ["pause", "relax", "move", "plan"] as const;
export type UrgeAction = (typeof URGE_ACTIONS)[number];

export const MIN_PLAY_MINUTES = 5;

export const isMotive = (value: unknown): value is Motive =>
  typeof value === "string" && Object.hasOwn(MOTIVES, value);

export const isScore = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
