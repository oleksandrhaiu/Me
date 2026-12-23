"use client";

/** Кружок ждёт, пока сервер посчитает очки, не дольше этого. */
const WAIT_MS = 4000;
const FLY_MS = 620;

interface Pending {
  id: string;
  node: HTMLElement;
  box: DOMRect;
  at: number;
}
let pending: Pending[] = [];
const fresh = () => (pending = pending.filter(({ at }) => performance.now() - at < WAIT_MS));

/** Задачу сделали: запоминаем её кружок очков и где он стоял. Полетит, когда очки засчитают. */
export function readyToFly(id: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const mark = document.querySelector<HTMLElement>(`[data-tell="${id}"] [data-points]`);
  const box = mark?.getBoundingClientRect();
  if (!mark || !box?.width || mark.dataset.points === "0") return;
  const { color, font } = getComputedStyle(mark);
  const node = mark.cloneNode(true) as HTMLElement;
  node.setAttribute("aria-hidden", "true");
  Object.assign(node.style, {
    position: "fixed",
    left: `${box.x}px`,
    top: `${box.y}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
    color,
    font,
    background: "var(--color-raised)",
  });
  pending = [...fresh().filter((item) => item.id !== id), { id, node, box, at: performance.now() }];
}

/** Отметку сняли — лететь нечему. */
export const cancelFly = (id: string) => (pending = pending.filter((item) => item.id !== id));
export const hasFlying = () => fresh().length > 0;

/** Кружки летят дугой в цель. Когда долетели все, зовём done: пора менять число. */
export function flyTo(target: HTMLElement, done: () => void): () => void {
  const flying = fresh();
  pending = [];
  const { x, y, width, height } = target.getBoundingClientRect();
  const flights = flying.map(({ node, box }, index) => {
    const dx = x + width / 2 - (box.x + box.width / 2);
    const dy = y + height / 2 - (box.y + box.height / 2);
    document.body.append(node);
    const flight = node.animate(
      [
        { translate: "0 0", scale: 1, opacity: 1, easing: "cubic-bezier(0.3, 0, 0.7, 0.6)" },
        // Сначала чуть вверх и вбок, потом вниз: дуга, а не прямая.
        {
          translate: `${dx * 0.45}px ${Math.min(dy * 0.25, dy * 0.5 - 60)}px`,
          scale: 1.25,
          opacity: 1,
          offset: 0.5,
          easing: "cubic-bezier(0.4, 0.2, 0.8, 1)",
        },
        { translate: `${dx}px ${dy}px`, scale: 0.6, opacity: 0.4 },
      ],
      { duration: FLY_MS, delay: index * 90, fill: "both" },
    );
    return flight.finished.catch(() => undefined).finally(() => node.remove());
  });
  let stopped = false;
  void Promise.all(flights).then(() => {
    if (stopped) return;
    done();
    target.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], {
      duration: 320,
      easing: "ease-out",
    });
  });
  return () => {
    stopped = true;
  };
}
