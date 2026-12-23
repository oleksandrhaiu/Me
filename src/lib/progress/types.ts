import type { Difficulty } from "@/lib/rules/points";
import type { Night } from "@/lib/rules/schedule";
import type { FocusRecord } from "@/lib/today/types";

export interface DayDetails {
  day: string;
  /** Начало дня по его времени закрытия. */
  startsAt: string;
  /** Пока день не закрыт, итога ещё нет. */
  points: number | null;
  /** Болезнь или поблажка. */
  rest: boolean;
  sleep: Night | null;
  records: FocusRecord[];
  tasks: { id: string; title: string; difficulty: Difficulty }[];
  habits: { id: string; name: string; emoji: string | null }[];
  games: { name: string; minutes: number }[];
}
