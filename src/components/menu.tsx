"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** Ширина списка с небольшим запасом до края экрана. */
const WIDTH = 232;
const WIDE = 280;
/** Если снизу меньше места, а сверху его больше, список открывается вверх. */
const HEIGHT = 320;
const WIDE_HEIGHT = 480;
/** Сколько оставить до края экрана. */
const EDGE = 12;

/**
 * Лист внизу телефона: список встаёт над всей формой во всю её ширину и ездит вместе с ней, варианты
 * в ряд. Форме нужен свой `relative`.
 */
export const MenuAbove = createContext(false);

/** Кнопка с выпадающим списком. Закрывается выбором, нажатием мимо и клавишей Esc. */
export function Menu({
  label,
  trigger,
  disabled = false,
  wide = false,
  children,
}: {
  label: string;
  trigger: ReactNode;
  disabled?: boolean;
  wide?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState({ right: false, up: false, room: 0 });
  const above = useContext(MenuAbove);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Esc закрывает только меню, а не панель под ним.
      event.stopPropagation();
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    // Над листом телефона клавиатура остаётся, и можно писать дальше. Календарю нужно её место.
    if (!above) {
      const chosen = list.current?.querySelector<HTMLElement>("[aria-pressed=true]");
      chosen?.focus({ preventScroll: true });
    } else if (wide) (document.activeElement as HTMLElement | null)?.blur();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, above, wide]);

  return (
    <div ref={ref} className={above ? "min-w-0" : "relative"}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        disabled={disabled}
        onClick={(event) => {
          const { left, top, bottom } = event.currentTarget.getBoundingClientRect();
          const below = window.innerHeight - bottom;
          const up = below < (wide ? WIDE_HEIGHT : HEIGHT) && top > below;
          setSide({
            right: left + (wide ? WIDE : WIDTH) > window.innerWidth,
            up,
            room: (up ? top : below) - EDGE,
          });
          setOpen(!open);
        }}
        className="flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold text-muted pointer-coarse:min-h-11 transition-colors hover:bg-foreground/8 hover:text-foreground disabled:opacity-50"
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
            ref={list}
            onKeyDown={(event) => {
              const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
              if (!step) return;
              event.preventDefault();
              const items = [...event.currentTarget.querySelectorAll("button:not(:disabled)")];
              const next = items.indexOf(document.activeElement!) + step;
              (items[(next + items.length) % items.length] as HTMLElement).focus();
            }}
            style={above ? undefined : { maxHeight: side.room }}
            className={`absolute z-20 flex overflow-y-auto overscroll-contain border border-foreground/10 bg-raised shadow-xl shadow-shade/50 ${
              above
                ? `inset-x-0 bottom-full mb-2 max-h-[calc(100dvh-12rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] rounded-card p-2 ${wide ? "flex-col" : "flex-wrap gap-1"}`
                : `flex-col rounded-control p-1 ${wide ? "w-68" : "w-56"} ${side.right ? "right-0" : "left-0"} ${side.up ? "bottom-full mb-1" : "top-full mt-1"}`
            }`}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({
  selected,
  disabled = false,
  onSelect,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  const above = useContext(MenuAbove);
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex items-center rounded-lg font-semibold transition-colors disabled:opacity-40 ${
        above
          ? "min-h-16 flex-1 basis-0 flex-col justify-center gap-1.5 px-1 py-2 text-center text-xs leading-tight"
          : "gap-2.5 px-3 py-2 text-left text-sm"
      } ${selected ? "bg-primary/20" : "hover:bg-foreground/8"}`}
    >
      {children}
    </button>
  );
}
