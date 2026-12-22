"use client";

import { useEffect, useState } from "react";
import type { TodayTask } from "@/lib/today/types";
import type { ListKey } from "./lists";

/** Галочка рисуется, название зачёркивается, и ещё миг, чтобы это увидеть. */
const LINGER_MS = 950;

type Held = ReadonlyMap<string, TodayTask>;
const NONE: Held = new Map();

/**
 * Только что сделанное дело ещё стоит на своём месте, пока доиграет галочка, и лишь потом уходит в
 * «Выполнено». На сервер отметка уходит сразу. Отметили несколько подряд — уйдут вместе, после
 * последнего: список не прыгает под курсором.
 *
 * Возвращает дела, где такие ещё открыты и стоят как до нажатия (срок, место, подзадачи), и их самих.
 */
export function useLinger(all: TodayTask[], list: ListKey): { tasks: TodayTask[]; held: Held } {
  const [seen, setSeen] = useState({ list, all });
  const [held, setHeld] = useState(NONE);
  // Сравниваем прямо при отрисовке: в эффекте строка успела бы мигнуть внизу.
  if (seen.list !== list || seen.all !== all) {
    setSeen({ list, all });
    if (seen.list !== list) setHeld(NONE);
    else {
      const before = new Map(seen.all.map((task) => [task.id, task]));
      const fresh = all.flatMap((task) => {
        const was = before.get(task.id);
        return task.done && was && !was.done ? [[task.id, was] as const] : [];
      });
      if (fresh.length) setHeld(new Map([...held, ...fresh]));
    }
  }
  useEffect(() => {
    if (held.size === 0) return;
    const timer = setTimeout(() => setHeld(NONE), LINGER_MS);
    return () => clearTimeout(timer);
  }, [held]);
  if (held.size === 0) return { tasks: all, held };
  // Вернули, пока стояло, — обычное открытое дело.
  return { tasks: all.map((task) => (task.done && held.get(task.id)) || task), held };
}
