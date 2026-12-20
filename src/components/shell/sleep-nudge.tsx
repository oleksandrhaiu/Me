"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SleepIcon, useNextMark } from "@/components/sleep/sleep-now";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { isTaskPath } from "./task-paths";

const HIDDEN = "me:sleep-nudge";

/**
 * Пока открыто окно отметки сна — плашка справа снизу на любом экране: встал утром, открыл
 * дела, а отметить подъём забыл. Одно нажатие отмечает, крестик прячет до следующего окна.
 */
export function SleepNudge() {
  const path = usePathname();
  const { state } = useToday();
  const { isBed, isOpen, title, hint, action, mark, pending, error } = useNextMark();
  const slot = state.nextSleep.opensAt;
  const [hidden, setHidden] = useState(
    () => typeof sessionStorage !== "undefined" && sessionStorage.getItem(HIDDEN) === slot,
  );
  const shown = isOpen && !hidden && path !== "/sleep" && state.mode !== "sick";
  const onTasks = isTaskPath(path);

  return (
    <AnimatePresence>
      {shown && (
        <motion.aside
          aria-label={t("Сон сейчас")}
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          className={`fixed right-4 z-20 flex w-76 items-center gap-3 rounded-card border border-white/10 bg-raised p-3 pl-3.5 shadow-2xl shadow-black/60 md:right-6 ${
            // У дел на компьютере та же карточка уже стоит в колонке слева: вторая не нужна.
            onTasks
              ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:hidden"
              : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6"
          }`}
        >
          <span
            aria-hidden
            className={`grid size-10 shrink-0 place-items-center rounded-full ${
              isBed ? "bg-primary/15 text-primary" : "bg-amber/15 text-amber"
            }`}
          >
            <SleepIcon isBed={isBed} className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{title}</span>
            <span className={`block text-xs ${error ? "text-danger" : "text-muted"}`}>
              {error ?? hint}
            </span>
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={() => void mark()}
            className="btn btn-primary shrink-0 px-3 py-2 text-xs"
          >
            {action}
          </button>
          <button
            type="button"
            aria-label={t("Скрыть")}
            title={t("Скрыть")}
            onClick={() => {
              sessionStorage.setItem(HIDDEN, slot);
              setHidden(true);
            }}
            className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border border-white/10 bg-raised text-muted shadow transition-colors hover:text-foreground"
          >
            <Icon path={ICONS.cross} className="size-3" />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
