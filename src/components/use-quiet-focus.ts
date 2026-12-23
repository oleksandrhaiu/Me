"use client";

import { useEffect, type RefObject } from "react";

/** Поля, которые открывают клавиатуру. У даты, времени и галочек своё поведение, их не трогаем. */
const TYPING =
  "textarea, input:not([type]), input[type=text], input[type=search], input[type=number], input[type=url], [contenteditable]:not([contenteditable=false])";

/**
 * Клавиатура убрана, а лист открыт: касание поля ставит курсор без прокрутки. Сам Safari сдвинул бы
 * экран к полю, которое ещё стоит внизу, и лист, поднятый над клавиатурой, оказался бы не на месте.
 */
export function useQuietFocus(sheet: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = sheet.current;
    if (!box) return;
    let start: { x: number; y: number; at: number } | null = null;

    const down = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = event.touches.length === 1 ? { x, y, at: event.timeStamp } : null;
    };
    const up = (event: TouchEvent) => {
      const from = start;
      start = null;
      if (!from || !event.cancelable || event.defaultPrevented) return;
      const { clientX: x, clientY: y } = event.changedTouches[0];
      // Потянули или удерживают — это не нажатие.
      if (Math.hypot(x - from.x, y - from.y) > 10 || event.timeStamp - from.at > 500) return;
      const target = event.target as Element;
      if (target.closest("button, a")) return;
      const field =
        target.closest<HTMLElement>(TYPING) ??
        target.closest<HTMLLabelElement>("label")?.control ??
        null;
      if (!field?.matches(TYPING)) return;
      // Клавиатура уже открыта: курсор ставит сам браузер, туда, куда нажали.
      if (document.activeElement?.matches(TYPING)) return;
      event.preventDefault();
      field.focus({ preventScroll: true });
      if (!field.isContentEditable) return;
      const caret = document.caretRangeFromPoint?.(x, y);
      if (caret && field.contains(caret.startContainer)) {
        getSelection()?.collapse(caret.startContainer, caret.startOffset);
      }
    };
    box.addEventListener("touchstart", down, { passive: true });
    box.addEventListener("touchend", up);
    return () => {
      box.removeEventListener("touchstart", down);
      box.removeEventListener("touchend", up);
    };
  }, [sheet]);
}
