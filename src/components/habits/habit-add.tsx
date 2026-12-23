"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Capsule, sheetPose, useKeyboard } from "@/components/today/mobile-add";
import { setSheet } from "@/components/shell/browse";
import { useToday } from "@/components/today/today-provider";
import { useQuietFocus } from "@/components/use-quiet-focus";
import { useSheetDrag } from "@/components/use-sheet-drag";
import { HabitForm } from "./habit-form";

/**
 * Новая привычка на телефоне: «+» в капсуле справа над меню, как у дел, слева в ней — настройка. Нажал — снизу выезжает
 * та же форма, что в окне на компьютере.
 */
export function HabitAdd({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const { habitId } = useToday();
  const keyboard = useKeyboard(open);
  const close = () => onOpen(false);

  // Вне экрана раздела, как у задач: свайп между разделами его сдвигает.
  return createPortal(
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
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-shade/50"
          />
        )}
      </AnimatePresence>
      {/* Открыта карточка привычки — капсула её не перекрывает. */}
      <Capsule
        shown={!open && !habitId}
        menu={t("Настройка привычек")}
        add={t("Новая привычка")}
        onMenu={() => setSheet("habits")}
        onAdd={() => onOpen(true)}
      />
      <AnimatePresence>
        {open && (
          <Sheet keyboard={keyboard} onClose={close}>
            <HabitForm onClose={close} />
          </Sheet>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}

/** Сам лист: растёт из угла, где была «+», и закрывается свайпом вниз. */
function Sheet({
  keyboard,
  onClose,
  children,
}: {
  keyboard: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useSheetDrag(ref, onClose);
  useQuietFocus(ref);
  return (
    <motion.section
      ref={ref}
      aria-label={t("Новая привычка")}
      initial={sheetPose(false, 0)}
      animate={sheetPose(true, keyboard)}
      exit={sheetPose(false, 0)}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      style={{ maxHeight: `calc(100dvh - ${keyboard}px - 4rem)` }}
      className="fixed inset-x-2 mb-[calc(-1*var(--pan,0px))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 origin-bottom-right overflow-y-auto overscroll-contain rounded-card bg-raised p-4 pt-0 shadow-2xl shadow-shade/60"
    >
      {children}
    </motion.section>
  );
}
