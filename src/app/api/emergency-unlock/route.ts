import { readJson, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { emergencyUnlock } from "@/lib/today/modes";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const reason = readText((await readJson(request)).reason, 500);
    if (!reason) throw new RuleError("Напиши, зачем открываешь шлюз", 400);
    await emergencyUnlock(context, reason);
  });
}
