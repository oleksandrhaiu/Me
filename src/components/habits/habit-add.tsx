"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Icon, ICONS } from "@/components/icon";
import { useKeyboard } from "@/components/today/mobile-add";
import { useToday } from "@/components/today/today-provider";
import { HabitForm } from "./habit-form";

/**
 * Новая привычка на телефоне: круглая «+» справа над меню, как у дел. Нажал — снизу выезжает
 * та же форма, что в окне на компьютере.
 */
export function HabitAdd({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const { habitId } = useToday();
  const still = useReducedMotion();
  const keyboard = useKeyboard(open);
  const close = () => onOpen(false);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onPointerDown={close}
            data-overlay="always"
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-black/50"
          />
        )}
      </AnimatePresence>
      {/* Открыта карточка привычки — кнопка её не перекрывает. */}
      {!open && !habitId && (
        <button
          type="button"
          aria-label={t("Новая привычка")}
          onClick={() => onOpen(true)}
          className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-primary text-background shadow-lg shadow-black/40 transition active:scale-95"
        >
          <Icon path={ICONS.plus} className="size-6 [stroke-width:2.2]" />
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.section
            aria-label={t("Новая привычка")}
            initial={{ y: still ? 0 : 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: still ? 0 : 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            onKeyDown={(event) => event.key === "Escape" && close()}
            style={{ marginBottom: keyboard, maxHeight: `calc(100dvh - ${keyboard}px - 4rem)` }}
            className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 overflow-y-auto overscroll-contain rounded-card bg-raised p-4 pt-0 shadow-2xl shadow-black/60"
          >
            <HabitForm onClose={close} />
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
