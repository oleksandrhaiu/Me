/**
 * Версии приложения для Mac и Windows. Приложение говорит свой номер начиная с NAMED_SINCE,
 * более старые молчат: значит, они старше и им тоже пора обновиться.
 */
export const NAMED_SINCE = "0.3.2";
/** С этой версии приложение умеет менять свою иконку. */
export const ICON_SINCE = "0.6.0";

const parts = (version: string) => version.replace(/^v/, "").split(".").map(Number);

/** a старше b. */
export function isOlder(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  for (let index = 0; index < Math.max(x.length, y.length); index++) {
    const diff = (x[index] ?? 0) - (y[index] ?? 0);
    if (diff !== 0) return diff < 0;
  }
  return false;
}

/** Пора ли обновиться: версия приложения или null, если оно номер не сообщает. */
export function needsUpdate(installed: string | null, latest: string): boolean {
  return installed === null ? !isOlder(latest, NAMED_SINCE) : isOlder(installed, latest);
}
