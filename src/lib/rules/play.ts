export const MIN_PLAY_MINUTES = 5;

export const isScore = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
