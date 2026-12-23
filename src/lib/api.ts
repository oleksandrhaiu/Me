import { t } from "@/lib/i18n";
import "server-only";
import { loadLanguage, withLanguage } from "@/lib/i18n/server";
import { RuleError } from "@/lib/rules/error";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, type OfflineStamp, type TodayContext } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

/** Превращает ошибки правил в понятный ответ, остальные скрывает за 500. */
export async function respond(handler: () => Promise<unknown>): Promise<Response> {
  return withLanguage(await loadLanguage(), async () => {
    try {
      const result = await handler();
      return result instanceof Response ? result : Response.json(result);
    } catch (error) {
      if (error instanceof RuleError) {
        return Response.json({ error: error.message, ...error.details }, { status: error.status });
      }
      console.error(error);
      return Response.json({ error: t("Что-то сломалось на сервере") }, { status: 500 });
    }
  });
}

export async function requireUserId(): Promise<string> {
  const userId = await currentUserId();
  if (!userId) throw new RuleError(t("Нужно войти"), 401);
  return userId;
}

/** Выполняет действие вошедшего пользователя и возвращает свежее состояние дня. */
export function respondWithToday(action?: (context: TodayContext) => Promise<unknown>) {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    await action?.(context);
    return getTodayState(context);
  });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) throw new RuleError(t("Неверный запрос"), 400);
  return body as Record<string, unknown>;
}

export function readText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") throw new RuleError(t("Неверный запрос"), 400);
  const text = value.trim();
  if (text.length > maxLength) throw new RuleError(t("Не длиннее {0} символов", maxLength), 400);
  return text;
}

/** Пропуск означает «нет». */
export function readFlag(value: unknown): boolean {
  if (value !== undefined && typeof value !== "boolean")
    throw new RuleError(t("Неверный запрос"), 400);
  return value ?? false;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Идентификатор, выданный клиентом: с ним новая строка видна сразу и не мигает. */
export function readNewId(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !UUID.test(value))
    throw new RuleError(t("Неверный запрос"), 400);
  return value;
}

/** Ссылка на список или дело: null убирает её, пропуск оставляет прежней. */
export function readLink(value: unknown): string | null | undefined {
  return value === null ? null : readNewId(value);
}

export async function readId(params: Promise<{ id: string }>): Promise<string> {
  const { id } = await params;
  if (!UUID.test(id)) throw new RuleError(t("Не найдено"), 404);
  return id;
}

export function readOfflineStamp({ dayDate, clientAt }: Record<string, unknown>): OfflineStamp {
  const isText = (value: unknown) => value === undefined || typeof value === "string";
  if (!isText(dayDate) || !isText(clientAt)) throw new RuleError(t("Неверный запрос"), 400);
  if (clientAt !== undefined && Number.isNaN(Date.parse(clientAt as string))) {
    throw new RuleError(t("Неверный запрос"), 400);
  }
  return { dayDate: dayDate as string | undefined, clientAt: clientAt as string | undefined };
}

/** Список id без повторов, не длиннее сотни. */
export function readIds(value: unknown): string[] {
  const valid =
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 100 &&
    value.every((id) => typeof id === "string" && UUID.test(id));
  if (!valid) throw new RuleError(t("Неверный запрос"), 400);
  return [...new Set(value)];
}
