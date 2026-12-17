"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { request, useRemote } from "@/components/people/remote";
import { useToday } from "@/components/today/today-provider";
import type { Roadmap, RoadmapChange } from "@/lib/rules/roadmaps";

/** Карта с сервера, а поверх неё правки, которые он ещё не подтвердил. */
export function useRoadmap(id: string) {
  const path = `/api/roadmaps/${id}`;
  const { showToast } = useToday();
  const { data, error, reload } = useRemote<Roadmap>(path);
  const [guesses, setGuesses] = useState<RoadmapChange[]>([]);
  const map = useMemo(
    () => data && guesses.reduce((current, guess) => guess(current), data),
    [data, guesses],
  );

  // Запросы идут по одному: блок должен появиться в базе раньше, чем вложенные в него.
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const change = useCallback(
    (guess: RoadmapChange, method: string, place: string, body?: unknown) => {
      setGuesses((current) => [...current, guess]);
      last.current = last.current.then(async () => {
        const result = await request(method, `${path}${place}`, body);
        if (result.error) showToast({ id: "roadmap", title: result.error, tone: "error" });
        await reload();
        setGuesses((current) => current.filter((item) => item !== guess));
      });
    },
    [path, reload, showToast],
  );

  return { map, error, change, refresh: reload };
}
