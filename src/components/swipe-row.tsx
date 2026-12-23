"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { swipeAxis, swipeOffset, swipeStage } from "@/lib/rules/swipe";

export interface SwipeAction {
  label: string;
  icon: string;
  tone: keyof typeof TONES;
  run: () => void;
}

const TONES = {
  done: "bg-done text-background",
  primary: "bg-primary text-background",
  danger: "bg-danger text-background",
  quiet: "bg-foreground/20 text-foreground",
} as const;

const BACK = "translate 260ms cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * Строка, которую смахивают пальцем: вправо — главное действие, влево — ещё одно или два
 * (второе включается, если тянуть дальше). Пока не дотянул, полоса бледная: отпустил — строка
 * вернулась. Вертикальную прокрутку ведёт сам браузер (touch-action), мышь строку не двигает.
 */
export function SwipeRow({
  right = [],
  left = [],
  children,
}: {
  right?: SwipeAction[];
  left?: SwipeAction[];
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; x: number; y: number; dx: number; moving: boolean } | null>(
    null,
  );
  const swiped = useRef(false);
  // Меняется только на порогах, а не на каждом кадре: место строки пишем прямо в стиль.
  const [shown, setShown] = useState<{ side: "left" | "right"; stage: number } | null>(null);

  function place(dx: number, animated: boolean) {
    const [row, back] = [content.current, strip.current];
    if (!row || !back) return;
    row.style.transition = animated ? BACK : "none";
    row.style.translate = dx ? `${dx}px 0` : "";
    back.style.transition = animated ? "width 260ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
    back.style.width = `${Math.abs(dx)}px`;
  }

  function move(event: PointerEvent) {
    const start = touch.current;
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    if (!start.moving) {
      const axis = swipeAxis(dx, event.clientY - start.y);
      if (axis === "y") touch.current = null;
      if (axis !== "x") return;
      start.moving = true;
      swiped.current = true;
      box.current?.setPointerCapture(event.pointerId);
    }
    const side = dx > 0 ? "right" : "left";
    const actions = side === "right" ? right : left;
    start.dx = dx;
    place(swipeOffset(dx, actions.length > 0), false);
    const stage = swipeStage(Math.abs(dx), box.current?.clientWidth ?? 0, actions.length);
    if (shown?.side !== side || shown.stage !== stage) setShown({ side, stage });
  }

  function end(event: PointerEvent, cancelled: boolean) {
    const start = touch.current;
    if (!start || event.pointerId !== start.id) return;
    touch.current = null;
    if (!start.moving) return;
    place(0, true);
    // Нажатие после свайпа браузер шлёт сразу же: позже это уже новое нажатие.
    setTimeout(() => (swiped.current = false));
    const actions = start.dx > 0 ? right : left;
    const stage = swipeStage(Math.abs(start.dx), box.current?.clientWidth ?? 0, actions.length);
    if (!cancelled && stage >= 0) actions[stage].run();
  }

  const action = shown && (shown.side === "right" ? right : left)[Math.max(0, shown.stage)];
  const armed = shown !== null && shown.stage >= 0;
  return (
    <div
      ref={box}
      data-swipe-row
      onPointerDown={(event) => {
        if (event.pointerType !== "touch" || !event.isPrimary) return;
        swiped.current = false;
        touch.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          dx: 0,
          moving: false,
        };
      }}
      // Удержали, и открылось меню: дальше палец строку не двигает.
      onContextMenu={() => {
        if (touch.current?.moving) place(0, true);
        touch.current = null;
      }}
      onPointerMove={move}
      onPointerUp={(event) => end(event, false)}
      onPointerCancel={(event) => end(event, true)}
      onClickCapture={(event) => {
        if (!swiped.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className={`w-full min-w-0 touch-pan-y pointer-coarse:select-none ${shown ? "overflow-x-clip" : ""}`}
    >
      <div
        ref={strip}
        aria-hidden
        onTransitionEnd={() => !touch.current && setShown(null)}
        className={`absolute inset-y-0 w-0 overflow-hidden rounded-control ${
          shown?.side === "left" ? "right-0" : "left-0"
        } ${action ? TONES[action.tone] : ""} ${armed ? "" : "opacity-45"}`}
      >
        {action && (
          <span
            className={`absolute inset-y-0 flex items-center gap-2 px-4 text-sm font-bold whitespace-nowrap ${
              shown.side === "left" ? "right-0 flex-row-reverse" : "left-0"
            }`}
          >
            <Icon
              path={action.icon}
              className={`size-5 transition-transform duration-150 ${armed ? "scale-115" : "scale-90"}`}
            />
            {action.label}
          </span>
        )}
      </div>
      <div ref={content} className="flex w-full items-center">
        {children}
      </div>
    </div>
  );
}
