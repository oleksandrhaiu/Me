"use client";

import { useEffect } from "react";
import { isAppleMobile } from "@/lib/rules/install";
import { SLOP_PX } from "@/lib/rules/swipe";

const HOLD_MS = 420;

/**
 * Удержание пальцем открывает то же меню, что правая кнопка мыши: у задач, привычек, списков и меток.
 * Android сам шлёт contextmenu, а Safari на iPhone — нет, поэтому шлём его за него. Меню открылось —
 * нажатия после отпускания не будет.
 */
export function HoldMenu() {
  useEffect(() => {
    if (!isAppleMobile(navigator.userAgent, navigator.maxTouchPoints)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let from = { x: 0, y: 0 };
    let held = false;
    const cancel = () => clearTimeout(timer);
    const down = (event: TouchEvent) => {
      cancel();
      held = false;
      const target = event.target as Element;
      if (event.touches.length !== 1 || target.closest("input, textarea, [contenteditable]"))
        return;
      const { clientX, clientY } = event.touches[0];
      from = { x: clientX, y: clientY };
      timer = setTimeout(() => {
        // Меню отменяет событие. Не отменил никто — меню здесь нет, и нажатие остаётся нажатием.
        held = !target.dispatchEvent(
          new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }),
        );
      }, HOLD_MS);
    };
    const move = (event: TouchEvent) => {
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - from.x, clientY - from.y) >= SLOP_PX) cancel();
    };
    const up = (event: TouchEvent) => {
      cancel();
      if (held && event.cancelable) event.preventDefault();
      held = false;
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", up, { passive: false });
    document.addEventListener("touchcancel", cancel);
    return () => {
      cancel();
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", cancel);
    };
  }, []);
  return null;
}
