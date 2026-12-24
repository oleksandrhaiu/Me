"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Подсветка, которая переезжает к активному пункту. Лежит внутри контейнера с
 * position: relative и ищет в нём [data-active=true]. Место измеряется заново после
 * каждой отрисовки, поэтому прокрутка и свёрнутые папки её не сбивают.
 */
export function Highlight({ className = "rounded-control bg-primary/15" }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef<HTMLElement | null>(null);
  const lastSpot = useRef("");

  const place = useCallback((moved = false) => {
    const mark = ref.current;
    const box = mark?.offsetParent;
    if (!mark || !box) return;
    const target = box.querySelector<HTMLElement>("[data-active=true]");
    // Скрытый на этой ширине пункт места не занимает: иначе подсветка уехала бы в угол.
    if (!target?.offsetWidth) {
      mark.style.opacity = "0";
      return;
    }
    const from = box.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = to.left - from.left - box.clientLeft + box.scrollLeft;
    const y = to.top - from.top - box.clientTop + box.scrollTop;
    // Наблюдатель зовёт сразу после переключения, а пункт на месте: не обрываем переезд к нему.
    const spot = [x, y, to.width, to.height].map(Math.round).join();
    if (mark.style.opacity === "1" && target === last.current && spot === lastSpot.current) return;
    lastSpot.current = spot;
    // Появляется сразу на месте, а не выезжает из угла. И не отстаёт от пункта, который сдвинула папка.
    const appears = mark.style.opacity !== "1" || (moved && target === last.current);
    last.current = target;
    if (appears) mark.style.transition = "none";
    mark.style.transform = `translate(${x}px, ${y}px)`;
    mark.style.width = `${to.width}px`;
    mark.style.height = `${to.height}px`;
    mark.style.opacity = "1";
    if (appears) {
      void mark.offsetWidth;
      mark.style.transition = "";
    }
  }, []);

  useLayoutEffect(() => place());
  useLayoutEffect(() => {
    const box = ref.current?.offsetParent ?? ref.current?.parentElement;
    if (!box) return;
    const observer = new ResizeObserver(() => place(true));
    observer.observe(box);
    // Папка складывается внутри, а сам контейнер остаётся прежним.
    for (const item of box.children) if (item !== ref.current) observer.observe(item);
    return () => observer.disconnect();
  });

  return (
    <span
      ref={ref}
      aria-hidden
      style={{ opacity: 0 }}
      className={`pointer-events-none absolute top-0 left-0 transition-[transform,width,height] duration-250 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${className}`}
    />
  );
}
