"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { withFocusStarted } from "@/lib/rules/optimistic";
import { useToday } from "./today-provider";

const DEFAULT_MINUTES = 25;

/** Запускает помодоро по делу и открывает экран фокуса. null, если сейчас нельзя. */
export function useStartFocus(): ((taskId: string) => void) | null {
  const { state, act, now } = useToday();
  const router = useRouter();

  const start = useCallback(
    (taskId: string) => {
      const id = crypto.randomUUID();
      act(
        "POST",
        "/api/focus",
        { action: "start", id, taskId, plannedMinutes: DEFAULT_MINUTES },
        withFocusStarted(id, taskId, DEFAULT_MINUTES, now()),
      );
      router.push("/focus");
    },
    [act, now, router],
  );
  return state.focus.active || state.session ? null : start;
}
