import { readJson, requireUserId, respond } from "@/lib/api";
import { parseSchedule, scheduleSettings } from "@/lib/rules/schedule";
import { assertWindows } from "@/lib/rules/settings";
import { zonedClock } from "@/lib/rules/time";
import { loadContext, unwrap } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

export async function PUT(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const windows = scheduleSettings(parseSchedule(await readJson(request)));
    const { db, closesAt, timeZone, now } = await loadContext(userId);
    assertWindows(windows, zonedClock(closesAt, timeZone));
    unwrap(
      await db
        .from("settings")
        .update({ ...windows, sleep_tuned: true, updated_at: now.toISOString() })
        .eq("user_id", userId),
    );
    return getTodayState(await loadContext(userId));
  });
}
