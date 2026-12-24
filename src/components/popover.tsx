"use client";

import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFadeOut } from "./ghost";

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
  above,
  passive = false,
  children,
}: {
  label: string;
  at: Point;
  onClose: () => void;
  /** Если снизу нет места, меню встаёт над этой линией, а не закрывает строку. */
  above?: number;
  /** Курсор остаётся в поле, меню только показывает варианты. */
  passive?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFadeOut(ref);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const place = () => {
      const fit = (start: number, size: number, screen: number) =>
        Math.max(MARGIN, Math.min(start, screen - size - MARGIN));
      box.style.left = `${fit(at.x, box.offsetWidth, window.innerWidth)}px`;
      const flip = above !== undefined && at.y + box.offsetHeight + MARGIN > window.innerHeight;
      const top = flip ? above - box.offsetHeight : at.y;
      // Не выше часов: на iPhone и iPad полоску под ними система размывает.
      box.style.top = `max(var(--top) + ${MARGIN}px, ${fit(top, box.offsetHeight, window.innerHeight)}px)`;
    };
    place();
    // Внутри меняются разделы, а с ними и высота.
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [at, above]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!passive) ref.current?.focus({ preventScroll: true });
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (ref.current?.contains(target)) return;
      onClose();
      // Пальцем мимо меню — только закрыть его, а не нажать то, что оказалось под пальцем.
      if (passive || event.pointerType !== "touch") return;
      if (target.closest("[role=dialog], [role=menu], dialog")) return;
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 400);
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
  }, [onClose, passive]);

  return createPortal(
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      onMouseDown={(event) => passive && event.preventDefault()}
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
      data-overlay="always"
      className="fixed z-40 flex max-h-[calc(100dvh-var(--top)-1rem)] w-66 has-data-wide:w-76 flex-col overflow-y-auto overscroll-contain rounded-2xl border border-foreground/10 bg-raised p-1.5 shadow-2xl shadow-shade/60 outline-none"
    >
      {children}
    </motion.div>,
    document.body,
  );
}
