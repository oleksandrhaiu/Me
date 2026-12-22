import { readJson, respondWithToday } from "@/lib/api";
import { readDay } from "@/lib/progress/day";
import { deleteNight, recordNight } from "@/lib/today/sleep";

type Context = RouteContext<"/api/sleep/nights/[day]">;

/** Пропущенная ночь вручную: { bed: "23:40", wake: "07:30" }. */
export async function PUT(request: Request, { params }: Context) {
  return respondWithToday(async (context) => {
    const { bed, wake } = await readJson(request);
    await recordNight(context, readDay((await params).day, context.dayDate), bed, wake);
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respondWithToday(async (context) =>
    deleteNight(context, readDay((await params).day, context.dayDate)),
  );
}
