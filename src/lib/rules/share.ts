/**
 * Возвращает next, но неизменившиеся части берёт из prev. Ответ сервера каждый раз
 * состоит из новых объектов, а так перерисовываются только строки, где что-то поменялось.
 */
export function share<T>(prev: unknown, next: T): T {
  if (Object.is(prev, next)) return next;
  if (typeof prev !== "object" || typeof next !== "object" || !prev || !next) return next;
  if (Array.isArray(prev) !== Array.isArray(next)) return next;

  const before = prev as Record<string, unknown>;
  const after = next as Record<string, unknown>;
  const keys = Object.keys(after);
  // Элементы списков сравниваем по id: при вставке в начало остальные не сдвигаются.
  const byId = Array.isArray(prev)
    ? new Map(prev.flatMap((item) => (item?.id ? [[item.id, item]] : [])))
    : null;
  const merged = keys.map((key) => {
    const item = after[key] as { id?: string } | null;
    return share((item?.id && byId?.get(item.id)) || before[key], after[key]);
  });
  const same =
    keys.length === Object.keys(before).length &&
    merged.every((item, index) => Object.is(item, before[keys[index]]));
  if (same) return prev as T;
  return (
    Array.isArray(next) ? merged : Object.fromEntries(keys.map((key, index) => [key, merged[index]]))
  ) as T;
}
