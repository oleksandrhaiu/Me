import { RuleError } from "./error";
import { MAX_SLOTS } from "./gate";
import { MAX_HARD_TASKS, type Difficulty } from "./points";

export function assertCanEditSlots(now: Date, locksAt: Date) {
  if (now >= locksAt) throw new RuleError("Список задач на сегодня уже зафиксирован");
}

export function assertCanAddSlot(now: Date, locksAt: Date, slotsTotal: number) {
  assertCanEditSlots(now, locksAt);
  if (slotsTotal >= MAX_SLOTS) throw new RuleError(`Больше ${MAX_SLOTS} задач на день нельзя`);
}

/** Иначе всё подряд стало бы «сложным». План помогает довести трудное дело до конца. */
export function assertHardTask(difficulty: Difficulty, plan: string | null, hardTotal: number) {
  if (difficulty !== "hard") return;
  if (hardTotal >= MAX_HARD_TASKS) {
    throw new RuleError(`Сложных дел в день не больше ${MAX_HARD_TASKS}`);
  }
  if (!plan) throw new RuleError("Для сложного дела напиши, что сделаешь, если застрянешь", 422);
}

export function assertNoteForImportant(isImportant: boolean, done: boolean, note: string | null) {
  if (isImportant && done && !note) {
    throw new RuleError("Для важной задачи напиши, что сделано", 422);
  }
}
