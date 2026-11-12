import "server-only";
import { RuleError } from "@/lib/rules/error";
import { currentUserId } from "@/lib/supabase/user";
import { getTodayState } from "@/lib/today/state";

/** Превращает ошибки правил в понятный ответ, остальные скрывает за 500. */
export async function respond(handler: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await handler());
  } catch (error) {
    if (error instanceof RuleError) {
      return Response.json({ error: error.message, ...error.details }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Что-то сломалось на сервере" }, { status: 500 });
  }
}

export async function requireUserId(): Promise<string> {
  const userId = await currentUserId();
  if (!userId) throw new RuleError("Нужно войти", 401);
  return userId;
}

/** Выполняет действие вошедшего пользователя и возвращает свежее состояние дня. */
export function respondWithToday(action?: (userId: string) => Promise<unknown>) {
  return respond(async () => {
    const userId = await requireUserId();
    await action?.(userId);
    return getTodayState(userId);
  });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) throw new RuleError("Неверный запрос", 400);
  return body as Record<string, unknown>;
}

export function readText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") throw new RuleError("Неверный запрос", 400);
  const text = value.trim();
  if (text.length > maxLength) throw new RuleError(`Не длиннее ${maxLength} символов`, 400);
  return text;
}
