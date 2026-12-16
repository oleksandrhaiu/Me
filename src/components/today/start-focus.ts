"use client";

import { useRouter } from "next/navigation";
import { withFocusStarted } from "@/lib/rules/optimistic";
import { useToday } from "./today-provider";

const DEFAULT_MINUTES = 25;

/** Запускает помодоро по делу и открывает экран фокуса. null, если сейчас нельзя. */
export function useStartFocus(): ((taskId: string) => void) | null {
  const { state, act } = useToday();
  const router = useRouter();
  if (state.focus.active || state.session) return null;

  return (taskId) => {
    const id = crypto.randomUUID();
    act(
      "POST",
      "/api/focus",
      { action: "start", id, taskId, plannedMinutes: DEFAULT_MINUTES },
      withFocusStarted(id, taskId, DEFAULT_MINUTES, Date.parse(state.serverTime)),
    );
    router.push("/focus");
  };
}
