import { t } from "@/lib/i18n";
import { readJson, readNewId, readText, respondWithToday } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { MAX_FOCUS_MINUTES } from "@/lib/rules/focus";
import { isScore } from "@/lib/rules/play";
import {
  finishFocus,
  noteDistraction,
  pauseFocus,
  resumeFocus,
  setFocusTask,
  startFocus,
} from "@/lib/today/focus";

export async function POST(request: Request) {
  return respondWithToday(async (context) => {
    const body = await readJson(request);
    switch (body.action) {
      case "start": {
        const { plannedMinutes } = body;
        if (plannedMinutes !== null && !isScore(plannedMinutes, 1, MAX_FOCUS_MINUTES)) {
          throw new RuleError(t("Фокус — от 1 минуты до 3 часов"), 422);
        }
        return startFocus(context, {
          id: readNewId(body.id),
          taskId: readNewId(body.taskId ?? undefined) ?? null,
          title: body.title == null ? null : readText(body.title, 100) || null,
          plannedMinutes,
        });
      }
      case "task":
        return setFocusTask(context, readNewId(body.taskId ?? undefined) ?? null);
      case "pause":
        return pauseFocus(context);
      case "resume":
        return resumeFocus(context);
      case "finish":
        return finishFocus(context, context.now);
      case "distraction": {
        const text = readText(body.text, 200);
        return text ? noteDistraction(context, text) : undefined;
      }
      default:
        throw new RuleError(t("Неверный запрос"), 400);
    }
  });
}
