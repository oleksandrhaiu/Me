import { readJson, respondWithToday } from "@/lib/api";
import { fixWake, recordSleep } from "@/lib/today/sleep";

export async function POST() {
  return respondWithToday((context) => recordSleep(context, "wake", "button"));
}

/** Встал раньше, чем отметился: { time: "07:00" }. */
export async function PATCH(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await fixWake(context, String(body.time ?? ""));
  });
}
