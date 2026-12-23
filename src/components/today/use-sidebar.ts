"use client";

import { useRouter } from "next/navigation";
import { withSidebar } from "@/lib/rules/optimistic";
import type { MobileTab } from "@/lib/rules/prefs";
import type { ExtraKey, Show, Sidebar } from "@/lib/rules/sidebar";
import { tabKeys, type GroupKey, type TabKey } from "./lists";
import { useToday } from "./today-provider";

/** Порядок, видимость и описания вкладок. */
export function useSidebar() {
  const { state, act, list, setList } = useToday();
  const router = useRouter();
  const { sidebar } = state;

  const save = (patch: Partial<Sidebar>) => {
    const next = { ...sidebar, ...patch };
    act("PUT", "/api/sidebar", next, withSidebar(next));
  };
  const without = <T>(items: Record<string, T>, key: string) =>
    Object.fromEntries(Object.entries(items).filter(([item]) => item !== key));

  return {
    setOrder: (order: string[]) => save({ order }),
    setShow(key: TabKey, show: Show) {
      save({
        show: show === "always" ? without(sidebar.show, key) : { ...sidebar.show, [key]: show },
      });
      if (show === "never" && key === list) {
        setList("today");
        router.push("/");
      }
    },
    setGroupHidden: (key: GroupKey, hidden: boolean) =>
      save({ show: hidden ? { ...sidebar.show, [key]: "never" } : without(sidebar.show, key) }),
    setExtra: (key: ExtraKey, on: boolean) =>
      save({ show: on ? without(sidebar.show, key) : { ...sidebar.show, [key]: "never" } }),
    setNav: (nav: MobileTab[]) => save({ nav }),
    setNote(key: TabKey, text: string) {
      const note = text.trim();
      if (note === (sidebar.notes[key] ?? "")) return;
      save({ notes: note ? { ...sidebar.notes, [key]: note } : without(sidebar.notes, key) });
    },
    moveToTop(key: TabKey) {
      save({ order: [key, ...tabKeys(state).filter((item) => item !== key)] });
    },
  };
}
