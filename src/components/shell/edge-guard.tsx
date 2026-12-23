"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useInstalled } from "@/components/use-installed";
import { SLOP_PX } from "@/lib/rules/swipe";
import { TABS } from "./app-nav";

/** Отсюда iPhone начинает свой жест «назад». */
const EDGE_PX = 24;
const ROOTS = new Set([...TABS.map(({ href }) => href), "/progress", "/people", "/settings"]);

/**
 * В приложении с иконки iPhone по свайпу от левого края листает страницы назад, как браузер. Между
 * разделами это только мешает: там жест гасим, а на вложенных экранах (раздел настроек, статья)
 * он остаётся. Погашенное касание браузер не считает нажатием, поэтому нажатие шлём сами.
 */
export function EdgeGuard() {
  const active = useInstalled();
  const path = usePathname();
  const root = ROOTS.has(path);

  useEffect(() => {
    if (!active || !root) return;
    let start: { x: number; y: number; target: Element } | null = null;
    const down = (event: TouchEvent) => {
      start = null;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.clientX > EDGE_PX || !event.cancelable) return;
      event.preventDefault();
      start = { x: touch.clientX, y: touch.clientY, target: event.target as Element };
    };
    const up = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const { x, y, target } = start;
      start = null;
      if (Math.hypot(touch.clientX - x, touch.clientY - y) >= SLOP_PX) return;
      const button = target.closest<HTMLElement>("a, button, summary, label, input, textarea");
      button?.focus({ preventScroll: true });
      (button ?? (target as HTMLElement)).click?.();
    };
    const drop = () => (start = null);
    document.addEventListener("touchstart", down, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", drop);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", drop);
    };
  }, [active, root]);
  return null;
}
