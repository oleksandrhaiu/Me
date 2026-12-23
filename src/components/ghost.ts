"use client";

import { useLayoutEffect, type RefObject } from "react";

const FADE = 130;

/**
 * Меню или окно закрылось — его снимок гаснет ещё мгновение, а не пропадает рывком. Само оно к этому
 * времени уже убрано, поэтому тем, кто его открывает, ничего делать не нужно. Снимок не нажимается.
 */
export function useFadeOut(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    return () => {
      const home = box.parentElement;
      const topLayer = box.matches("dialog[open]") || box.hasAttribute("popover");
      const ghost = box.cloneNode(true) as HTMLElement;
      const inner = box.querySelectorAll<HTMLElement>("*");
      const scrolled = [...inner].flatMap((item, index) =>
        item.scrollTop ? [[index, item.scrollTop] as const] : [],
      );
      const top = box.scrollTop;
      // Ждём, пока React уберёт само меню. Если оно осталось на месте, гасить нечего.
      queueMicrotask(() => {
        if (box.isConnected || !home?.isConnected) return;
        ghost.removeAttribute("open");
        ghost.removeAttribute("data-overlay");
        ghost.setAttribute("aria-hidden", "true");
        ghost.inert = true;
        ghost.classList.add("ghost");
        if (topLayer) ghost.setAttribute("popover", "manual");
        document.body.append(ghost);
        if (topLayer) ghost.showPopover?.();
        ghost.scrollTop = top;
        const items = ghost.querySelectorAll<HTMLElement>("*");
        for (const [index, value] of scrolled) items[index].scrollTop = value;
        setTimeout(() => ghost.remove(), FADE);
      });
    };
  }, [ref]);
}
