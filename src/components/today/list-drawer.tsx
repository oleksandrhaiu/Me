"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { NowCards } from "@/components/shell/now-cards";
import { t } from "@/lib/i18n";
import { ListNav } from "./list-nav";
import { useToday } from "./today-provider";

/** Палец от правого края влево открывает списки: под большой палец правой руки. */
const EDGE = 28;
const PULL = 56;

export function useEdgeSwipe(onOpen: () => void) {
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const down = (event: TouchEvent) => {
      const touch = event.touches[0];
      start =
        touch && touch.clientX >= window.innerWidth - EDGE
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dx = start.x - touch.clientX;
      const dy = Math.abs(touch.clientY - start.y);
      if (dy > dx) start = null;
      else if (dx > PULL) {
        start = null;
        onOpen();
      }
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
    };
  }, [onOpen]);
}

/** Списки дел на телефоне: выезжают справа кнопкой или свайпом и прячутся после выбора. */
export function ListDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const still = useReducedMotion();
  const { list } = useToday();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  // Выбрал вкладку — панель уходит.
  const [shownFor, setShownFor] = useState(list);
  if (shownFor !== list) {
    setShownFor(list);
    if (open) onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-40 bg-black/55 md:hidden"
          />
          <motion.aside
            aria-label={t("Списки дел")}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: still ? 0 : 0.26, ease: [0.2, 0.8, 0.2, 1] }}
            // Не drag из motion: он перехватывает касания, и список внутри не прокручивался.
            onTouchStart={(event) => {
              const touch = event.touches[0];
              swipe.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
            }}
            onTouchMove={(event) => {
              const touch = event.touches[0];
              const start = swipe.current;
              if (!touch || !start) return;
              const dx = touch.clientX - start.x;
              if (Math.abs(touch.clientY - start.y) > Math.abs(dx)) swipe.current = null;
              else if (dx > PULL) {
                swipe.current = null;
                onClose();
              }
            }}
            className="fixed top-0 right-0 -bottom-[50vh] z-40 flex w-[min(20rem,84vw)] touch-pan-y flex-col gap-4 overflow-y-auto overscroll-contain [&>*]:shrink-0 rounded-l-card border-l border-white/8 bg-pane p-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(50vh+max(1rem,env(safe-area-inset-bottom)))] shadow-2xl shadow-black/60 md:hidden"
          >
            <ListNav />
            <NowCards />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
