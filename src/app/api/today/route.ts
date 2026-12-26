import { requireUserId, respond } from "@/lib/api";
import { loadContext } from "@/lib/today/context";
import { sendDue } from "@/lib/today/notify";
import { getTodayState } from "@/lib/today/state";

/** Открытое приложение спрашивает раз в минуту, заодно проверяем уведомления: планировщик обходит не всех. */
export async function GET() {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    const state = await getTodayState(context);
    const fresh = await sendDue(context, state).catch((error) => {
      // Без уведомлений приложение всё равно должно открыться.
      console.error("Уведомления не отправлены", error);
      return [];
    });
    return { ...state, notices: [...state.notices, ...fresh] };
  });
}
