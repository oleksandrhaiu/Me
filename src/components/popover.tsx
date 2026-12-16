"use client";

import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const MARGIN = 8;

export interface Point {
  x: number;
  y: number;
}

/** Меню у курсора. Всегда целиком на экране, закрывается нажатием мимо и клавишей Esc. */
export function Popover({
  label,
  at,
  onClose,
  children,
}: {
  label: string;
  at: Point;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const place = () => {
      const fit = (start: number, size: number, screen: number) =>
        Math.max(MARGIN, Math.min(start, screen - size - MARGIN));
      box.style.left = `${fit(at.x, box.offsetWidth, window.innerWidth)}px`;
      box.style.top = `${fit(at.y, box.offsetHeight, window.innerHeight)}px`;
    };
    place();
    // Внутри меняются разделы, а с ними и высота.
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [at]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
      before?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  return createPortal(
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const items = [...event.currentTarget.querySelectorAll("button:not(:disabled), input")];
        const index = items.indexOf(document.activeElement!);
        const next = index < 0 && step < 0 ? items.length - 1 : index + step;
        (items[(next + items.length) % items.length] as HTMLElement).focus();
      }}
      className="fixed z-40 flex max-h-[calc(100dvh-1rem)] w-66 flex-col overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-raised p-1.5 shadow-2xl shadow-black/60 outline-none"
    >
      {children}
    </motion.div>,
    document.body,
  );
}
