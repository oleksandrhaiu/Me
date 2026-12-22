"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

/** Меньшее движение — это нажатие, а не перетаскивание. */
const START_PX = 6;
const EDGE_PX = 40;

export interface Dragged {
  kind: "task" | "tab";
  id: string;
  label: string;
}

export interface DropTarget {
  key: string;
  /** Где указатель внутри цели: 0 — верхний край, 1 — нижний. У меток в ряд — левый и правый. */
  ratio: number;
}

type Grab = (event: ReactPointerEvent, dragged: Dragged) => void;

const GrabContext = createContext<Grab>(() => {});
const DragContext = createContext<{ dragged: Dragged | null; target: DropTarget | null }>({
  dragged: null,
  target: null,
});

/** Начинает перетаскивание мышью. На телефоне палец прокручивает, там есть меню. */
export const useGrab = () => useContext(GrabContext);
export const useDrag = () => useContext(DragContext);

/**
 * Перетаскивание на событиях указателя. Встроенное в браузер не подходит: в Firefox
 * его нельзя начать с кнопки, а строки дел и вкладки — это кнопки.
 * Цель — любой элемент с data-tab.
 */
export function DragProvider({
  onDrop,
  children,
}: {
  onDrop: (dragged: Dragged, target: DropTarget) => void;
  children: ReactNode;
}) {
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => () => stop.current?.(), []);

  const grab = useCallback<Grab>((event, item) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    stop.current?.();
    const start = { x: event.clientX, y: event.clientY };
    let moving = false;
    let over: DropTarget | null = null;

    const move = (next: PointerEvent) => {
      const { clientX: x, clientY: y } = next;
      if (!moving) {
        if (Math.hypot(x - start.x, y - start.y) < START_PX) return;
        moving = true;
        window.getSelection()?.removeAllRanges();
        document.body.classList.add("dragging");
        setDragged(item);
      }
      if (ghost.current) ghost.current.style.transform = `translate(${x + 14}px, ${y + 10}px)`;
      const under = document.elementFromPoint(x, y);
      const tab = under?.closest<HTMLElement>("[data-tab]");
      if (tab) {
        const box = tab.getBoundingClientRect();
        const across = tab.dataset.axis === "x";
        over = {
          key: tab.dataset.tab!,
          ratio: across ? (x - box.left) / box.width : (y - box.top) / box.height,
        };
      } else {
        over = null;
      }
      setTarget(over);
      const pane = under?.closest(".pane");
      if (pane) {
        const box = pane.getBoundingClientRect();
        if (y < box.top + EDGE_PX) pane.scrollBy(0, -10);
        else if (y > box.bottom - EDGE_PX) pane.scrollBy(0, 10);
      }
    };
    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", onKey, true);
      document.body.classList.remove("dragging");
      setDragged(null);
      setTarget(null);
      stop.current = null;
    };
    const up = () => {
      finish();
      if (!moving) return;
      // После перетаскивания браузер ещё присылает нажатие, оно открыло бы дело.
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true));
      if (over) drop.current(item, over);
    };
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape" || !moving) return;
      key.stopPropagation();
      finish();
    };
    stop.current = finish;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", onKey, true);
  }, []);

  return (
    <GrabContext value={grab}>
      <DragContext value={{ dragged, target }}>
        {children}
        <div
          ref={ghost}
          aria-hidden
          className={`pointer-events-none fixed top-0 left-0 z-50 max-w-64 truncate rounded-control bg-raised px-3.5 py-2 text-sm font-semibold shadow-xl shadow-shade/50 ring-1 ring-primary/60 ${dragged ? "" : "invisible"}`}
        >
          {dragged?.label}
        </div>
      </DragContext>
    </GrabContext>
  );
}
