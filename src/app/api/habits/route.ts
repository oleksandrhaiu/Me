import { readIds, readJson, readNewId, respondWithToday } from "@/lib/api";
import { readHabit } from "@/lib/api-habits";
import { addHabit, orderHabits } from "@/lib/today/habits";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await addHabit(context, readNewId(body.id), readHabit({ ...body, name: body.name ?? "" }));
  });
}

/** { order } — все привычки в новом порядке. */
export async function PUT(request: Request) {
  return respondWithToday(async (context) => {
    const { order } = await readJson(request);
    await orderHabits(context, readIds(order));
  });
}
