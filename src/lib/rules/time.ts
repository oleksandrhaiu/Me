// Даты дней — строки YYYY-MM-DD, время суток — HH:MM:SS, как их отдаёт Postgres.

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function isWeekend(date: string): boolean {
  return [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
}

function wallClock(instant: Date, timeZone: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
  };
}

/** Время на часах в поясе timeZone: HH:MM:SS. */
export const zonedClock = (instant: Date, timeZone: string) => wallClock(instant, timeZone).time;

/** Момент, когда часы в поясе timeZone показывают указанные дату и время. */
export function zonedInstant(date: string, time: string, timeZone: string): Date {
  const asUtc = Date.parse(`${date}T${time}Z`);
  const offsetAt = (timestamp: number) => {
    const local = wallClock(new Date(timestamp), timeZone);
    return Date.parse(`${local.date}T${local.time}Z`) - timestamp;
  };
  // Второй проход уточняет смещение рядом с переводом часов.
  const approximate = asUtc - offsetAt(asUtc);
  return new Date(asUtc - offsetAt(approximate));
}

/** Логическая дата: до времени закрытия дня ещё идёт вчерашний день. */
export function dayDateAt(now: Date, timeZone: string, dayCloseTime: string): string {
  const { date, time } = wallClock(now, timeZone);
  return time < dayCloseTime ? addDays(date, -1) : date;
}

/**
 * День, который идёт сейчас. Закрытый день заново не открывается, даже если
 * после смены часового пояса на часах снова вчера.
 */
export function currentDay(
  now: Date,
  timeZone: string,
  dayCloseTime: string,
  lastClosedDay: string | null,
): string {
  const day = dayDateAt(now, timeZone, dayCloseTime);
  if (lastClosedDay === null || day > lastClosedDay) return day;
  return addDays(lastClosedDay, 1);
}

/** Момент, когда день закрывается: время закрытия следующей календарной даты. */
export function dayClosesAt(dayDate: string, timeZone: string, dayCloseTime: string): Date {
  return zonedInstant(addDays(dayDate, 1), dayCloseTime, timeZone);
}
