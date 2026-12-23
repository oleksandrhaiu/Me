import { readId, readJson, readText, respondWithToday } from "@/lib/api";
import { readDay } from "@/lib/progress/day";
import { MAX_HABIT_NOTE } from "@/lib/rules/habit-part";
import { noteHabitDay } from "@/lib/today/habits";

/** Заметка к сегодняшнему или прошедшему дню: { day, note }. Пустая убирает её. */
export async function POST(request: Request, { params }: RouteContext<"/api/habits/[id]/note">) {
  return respondWithToday(async (context) => {
    const id = await readId(params);
    const { day, note } = await readJson(request);
    await noteHabitDay(context, id, readDay(day, context.dayDate), readText(note, MAX_HABIT_NOTE));
  });
}
