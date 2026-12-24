"use client";

import { useEffect, useState } from "react";
import { duePassed } from "@/lib/rules/tasks";
import { useToday } from "./today-provider";

/** Прошло ли время задачи. Меняется само ровно в эту минуту, без обновления страницы. */
export function usePassed(task: { day: string | null; time?: string | null; done?: boolean }) {
  const { state, now } = useToday();
  const { timeZone, serverTime } = state;
  const { day, time, done } = task;
  const [at, setAt] = useState(() => Date.parse(serverTime));

  useEffect(() => {
    if (!day || !time || done) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = now();
      setAt(current);
      timer = setTimeout(tick, 60_000 - (current % 60_000));
    };
    timer = setTimeout(tick);
    return () => clearTimeout(timer);
  }, [day, time, done, now]);

  return duePassed(task, timeZone, at);
}
