"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { PHONE } from "@/components/use-media";

const MS = 260;

/**
 * Содержимое листа сменилось (view) — высота плавно переходит к новой, а не прыгает. Только на телефоне:
 * на компьютере панель всегда во всю высоту.
 */
export function useSmoothHeight(sheet: RefObject<HTMLElement | null>, view: string) {
  const height = useRef(0);
  const shown = useRef(view);
  const running = useRef<Animation | null>(null);

  useEffect(() => {
    const box = sheet.current;
    if (!box) return;
    const observer = new ResizeObserver(() => (height.current = box.offsetHeight));
    observer.observe(box);
    return () => observer.disconnect();
  }, [sheet]);

  // До отрисовки: в height ещё прежняя высота, а в разметке уже новое содержимое.
  useLayoutEffect(() => {
    const box = sheet.current;
    if (!box || shown.current === view) return;
    shown.current = view;
    const from = height.current;
    running.current?.cancel();
    const to = box.offsetHeight;
    if (
      !from ||
      from === to ||
      !window.matchMedia(PHONE).matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    running.current = box.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: MS,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  }, [sheet, view]);
}
