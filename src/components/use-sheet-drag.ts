"use client";

import { useEffect, useRef, type RefObject } from "react";
import { PHONE } from "@/components/use-media";
import { closesSheet, swipeAxis } from "@/lib/rules/swipe";

/** Прокручено ли что-нибудь между местом касания и листом: тогда палец крутит, а не закрывает. */
function scrolledInside(from: Element | null, sheet: HTMLElement): boolean {
  for (let node = from; node; node = node.parentElement) {
    if (node.scrollTop > 0) return true;
    if (node === sheet) return false;
  }
  return false;
}

/**
 * Лист снизу идёт за пальцем с любого места и закрывается, если его утащили вниз или смахнули.
 * property — чем двигать: другим из двух лист уже двигает анимация, и вместе они складываются.
 */
export function useSheetDrag(
  sheet: RefObject<HTMLElement | null>,
  onClose: () => void,
  property: "translate" | "transform" = "translate",
) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const box = sheet.current;
    if (!box) return;
    let start: { x: number; y: number } | null = null;
    let dragging = false;
    let offset = 0;
    let last = { y: 0, at: 0, speed: 0 };

    const place = (y: number, animated: boolean) => {
      offset = y;
      box.style.transition = animated ? `${property} 240ms cubic-bezier(0.2, 0.8, 0.2, 1)` : "none";
      box.style[property] =
        y === 0 ? "" : property === "translate" ? `0 ${y}px` : `translateY(${y}px)`;
    };
    const down = (event: TouchEvent) => {
      const target = event.target as Element;
      const typing = target.closest("input, textarea, select, [contenteditable]");
      start = null;
      dragging = false;
      // За ручку переставляют строку, а не тянут лист.
      if (target.closest("[data-grip]")) return;
      if (event.touches.length !== 1 || !window.matchMedia(PHONE).matches) return;
      if (typing?.contains(document.activeElement) || scrolledInside(target, box)) return;
      const { clientX: x, clientY: y } = event.touches[0];
      start = { x, y };
      last = { y, at: event.timeStamp, speed: 0 };
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if (!dragging) {
        const axis = swipeAxis(x - start.x, y - start.y);
        // Первое же движение вниз не отдаём прокрутке: начавшуюся уже не остановить.
        if (axis === null && y > start.y && y - start.y > Math.abs(x - start.x)) {
          if (event.cancelable) event.preventDefault();
        }
        if (axis === null) return;
        if (axis === "x" || y < start.y || !event.cancelable) {
          start = null;
          return;
        }
        dragging = true;
      }
      event.preventDefault();
      const passed = Math.max(1, event.timeStamp - last.at);
      last = { y, at: event.timeStamp, speed: (y - last.y) / passed };
      place(Math.max(0, y - start.y), false);
    };
    const up = (event: TouchEvent) => {
      if (!dragging) return;
      dragging = false;
      start = null;
      const speed = event.timeStamp - last.at > 80 ? 0 : last.speed;
      // Уходящий лист остаётся, где его отпустили: анимация закрытия продолжает движение.
      if (event.type === "touchend" && closesSheet(offset, box.clientHeight, speed))
        close.current();
      else place(0, true);
    };
    box.addEventListener("touchstart", down, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", up);
    box.addEventListener("touchcancel", up);
    return () => {
      box.removeEventListener("touchstart", down);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", up);
      box.removeEventListener("touchcancel", up);
    };
  }, [sheet, property]);
}
