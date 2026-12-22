import { readJson, respondWithToday } from "@/lib/api";
import { fixBed, recordSleep } from "@/lib/today/sleep";

export async function POST() {
  return respondWithToday((context) => recordSleep(context, "bed", "button"));
}

/** Лёг позже, чем отметил: { time: "00:40" }. */
export async function PATCH(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    await fixBed(context, String(body.time ?? ""));
  });
}
