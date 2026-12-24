"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useSheetDrag } from "@/components/use-sheet-drag";
import { setSheet, sheetGone, useSheet, type Sheet } from "./browse";

const close = () => setSheet(null);

/** Esc закрывает то, что открыто над нижним меню. */
function useEscape(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
}

/**
 * Лист снизу на телефоне. Выезжает из-под нижнего меню и туда же уходит: свайпом вниз с любого
 * места, нажатием мимо, Esc или любой кнопкой меню.
 */
export function BottomSheet({
  id,
  label,
  blur = false,
  children,
}: {
  id: Sheet;
  label: string;
  /** Экран под листом размыт, а не только затемнён. */
  blur?: boolean;
  children: ReactNode;
}) {
  const open = useSheet() === id;
  useEscape(open);

  return (
    <AnimatePresence onExitComplete={sheetGone}>
      {open && (
        <Panel label={label} blur={blur}>
          {children}
        </Panel>
      )}
    </AnimatePresence>
  );
}

function Panel({ label, blur, children }: { label: string; blur: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  useSheetDrag(ref, close);
  return (
    <>
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={close}
        data-overlay="always"
        className={`fixed inset-x-0 top-0 -bottom-[50vh] z-40 md:hidden ${blur ? "bg-background/40 backdrop-blur-lg" : "bg-shade/55"}`}
      />
      <motion.aside
        ref={ref}
        aria-label={label}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: still ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed inset-x-0 bottom-0 z-40 flex max-h-[calc(100dvh-var(--top)-1.5rem)] flex-col overflow-y-auto overscroll-contain rounded-t-card bg-pane px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-2xl shadow-shade/60 [&>*]:shrink-0 md:hidden"
      >
        <div aria-hidden className="sticky top-0 z-10 -mx-3 grid h-7 place-items-center bg-pane">
          <span className="h-1 w-9 rounded-full bg-foreground/20" />
        </div>
        {children}
      </motion.aside>
    </>
  );
}
