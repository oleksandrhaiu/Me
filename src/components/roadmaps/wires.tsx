"use client";

import { useLayoutEffect, useRef } from "react";

export interface Wire {
  from: string;
  to: string;
  side: "left" | "right" | "down";
  done: boolean;
}

const CORNER = 8;

/** Пунктир под прямым углом со скруглением: вбок, по общей вертикали и снова вбок. */
function elbow(x1: number, y1: number, x2: number, y2: number) {
  const middle = (x1 + x2) / 2;
  const radius = Math.min(CORNER, Math.abs(y2 - y1) / 2, Math.abs(x2 - x1) / 2);
  if (radius < 1) return `M${x1} ${y1}H${x2}`;
  const across = Math.sign(x2 - x1) * radius;
  const down = Math.sign(y2 - y1) * radius;
  return (
    `M${x1} ${y1}H${middle - across}Q${middle} ${y1} ${middle} ${y1 + down}` +
    `V${y2 - down}Q${middle} ${y2} ${middle + across} ${y2}H${x2}`
  );
}

/**
 * Линии между блоками. Высота блоков зависит от текста, поэтому концы линий берём
 * с экрана. Рисуем мимо React: при смене ширины окна это происходит на каждом кадре.
 */
export function Wires({ wires }: { wires: Wire[] }) {
  const ref = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const svg = ref.current;
    const board = svg?.parentElement;
    if (!svg || !board) return;
    const draw = () => {
      const base = board.getBoundingClientRect();
      const box = (id: string) => board.querySelector(`[data-wire="${id}"]`)?.getBoundingClientRect();
      wires.forEach(({ from, to, side }, index) => {
        const start = box(from);
        const end = box(to);
        if (!start || !end) return;
        let line: string;
        if (side === "down") {
          const x1 = start.left + start.width / 2 - base.left;
          const x2 = end.left + end.width / 2 - base.left;
          const y1 = start.bottom - base.top;
          const y2 = end.top - base.top;
          const middle = (y1 + y2) / 2;
          // На развилке линия плавно расходится и так же сходится.
          line =
            Math.abs(x1 - x2) < 1
              ? `M${x1} ${y1}V${y2}`
              : `M${x1} ${y1}C${x1} ${middle} ${x2} ${middle} ${x2} ${y2}`;
        } else {
          const left = side === "left";
          const x1 = (left ? start.left : start.right) - base.left;
          const x2 = (left ? end.right : end.left) - base.left;
          const y1 = start.top + start.height / 2 - base.top;
          const y2 = end.top + end.height / 2 - base.top;
          line = elbow(x1, y1, x2, y2);
        }
        svg.children[index]?.setAttribute("d", line);
      });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(board);
    return () => observer.disconnect();
  }, [wires]);

  return (
    <svg
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 hidden size-full overflow-visible @3xl:block"
      fill="none"
    >
      {wires.map(({ from, to, side, done }) => (
        <path
          key={`${from}-${to}`}
          className={done ? "stroke-success" : side === "down" ? "stroke-primary" : "stroke-primary/55"}
          strokeWidth={side === "down" ? 2 : 1.5}
          strokeDasharray={side === "down" ? undefined : "4 4"}
        />
      ))}
    </svg>
  );
}
