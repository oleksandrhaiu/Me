import { RuleError } from "./error";
import { MAX_SLOTS } from "./gate";

export function assertCanEditSlots(now: Date, locksAt: Date) {
  if (now >= locksAt) throw new RuleError("Список задач на сегодня уже зафиксирован");
}

export function assertCanAddSlot(now: Date, locksAt: Date, slotsTotal: number) {
  assertCanEditSlots(now, locksAt);
  if (slotsTotal >= MAX_SLOTS) throw new RuleError(`Больше ${MAX_SLOTS} задач на день нельзя`);
}

export function assertNoteForImportant(isImportant: boolean, done: boolean, note: string | null) {
  if (isImportant && done && !note) {
    throw new RuleError("Для важной задачи напиши, что сделано", 422);
  }
}
