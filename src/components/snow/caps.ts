import { CAP_CELL_PX, refill, sweep } from "@/lib/rules/snow";
import type { Burst, Puff } from "./engine";

/**
 * Снежные шапки на элементах с классом snow-cap. Сама шапка — ::before в globals.css, здесь её рост
 * и то, как её счищают курсором: счищенное вырезает clip-path (--snow-clip), потом снег нападает.
 * С data-snow-burst весь снег разлетается, как только внутри поставили курсор, и пока он там, не копится.
 */

const CAPPED = ".snow-cap";
const BURSTS = "[data-snow-burst]";
/** Шапка нарастает за минуту такими шагами: между ними высоту ведёт сам браузер. */
const STEPS = 12;
const STEP_MS = 5000;
/** Курсор достаёт до снега чуть выше и чуть ниже края карточки. */
const REACH_UP_PX = 12;
const REACH_DOWN_PX = 5;

interface Cap {
  cells: number[];
  /** Отступ шапки от левого края карточки и ширина самой карточки, для которой он посчитан. */
  left: number;
  width: number;
}

/** Ниже этой доли высоты счищенное место ещё пустое: тонкий слой выглядел бы линией. */
const THIN = 0.4;

const clipOf = (cells: number[]) => {
  const last = Math.max(1, cells.length - 1);
  const top = cells.map(
    (rest, index) =>
      `${((index / last) * 100).toFixed(2)}% ${((1 - (rest < THIN ? 0 : rest)) * 100).toFixed(0)}%`,
  );
  return `polygon(0% 100%, ${top.join(", ")}, 100% 100%)`;
};

export function startCaps(puff: Puff, burst: Burst): () => void {
  const root = document.documentElement;
  const swept = new Map<HTMLElement, Cap>();
  let before: { target: HTMLElement; x: number } | null = null;

  // Счищенное исчезает сразу: переход, даже короткий, каждое движение курсора начинало бы заново,
  // и снег пропадал бы с опозданием. Плавно он только нарастает.
  function show(target: HTMLElement, cap: Cap, time: string) {
    target.style.setProperty("--snow-clip", clipOf(cap.cells));
    target.style.setProperty("--snow-clip-time", time);
  }
  function clean(target: HTMLElement) {
    target.style.removeProperty("--snow-clip");
    target.style.removeProperty("--snow-clip-time");
    swept.delete(target);
  }

  function capOf(target: HTMLElement, width: number): Cap {
    const known = swept.get(target);
    if (known && Math.abs(known.width - width) < 1) return known;
    const style = getComputedStyle(target, "::before");
    const cells = Math.max(2, Math.round(parseFloat(style.width) / CAP_CELL_PX));
    return { cells: Array<number>(cells).fill(1), left: parseFloat(style.left), width };
  }

  function move({ clientX: x, clientY: y }: PointerEvent) {
    // Курсор над краем карточки: сама она начинается чуть ниже.
    const target = document.elementFromPoint(x, y + REACH_UP_PX)?.closest<HTMLElement>(CAPPED);
    const box = target?.getBoundingClientRect();
    if (!target || !box || y < box.top - REACH_UP_PX || y > box.top + REACH_DOWN_PX) {
      before = null;
      return;
    }
    const from = before?.target === target ? before.x : x;
    before = { target, x };
    const cap = capOf(target, box.width);
    const taken = sweep(cap.cells, from - box.left - cap.left, x - box.left - cap.left);
    if (taken === 0) return;
    swept.set(target, cap);
    show(target, cap, "0s");
    const grown = Number(root.style.getPropertyValue("--snow-cap"));
    puff(x, box.top, taken * grown, x - from);
  }

  /** Стряхивает всю шапку разом. */
  function shake(target: HTMLElement) {
    const box = target.getBoundingClientRect();
    const cap = capOf(target, box.width);
    const left = cap.cells.reduce((sum, rest) => sum + rest, 0) / cap.cells.length;
    cap.cells.fill(0);
    swept.set(target, cap);
    show(target, cap, "0s");
    const grown = Number(root.style.getPropertyValue("--snow-cap"));
    burst(box.left + cap.left, box.top, box.width - cap.left * 2, left * grown);
  }
  function focus({ target }: FocusEvent) {
    const capped = (target as HTMLElement).closest<HTMLElement>(BURSTS);
    if (capped) shake(capped);
  }

  let step = 0;
  function grow() {
    if (step < STEPS) {
      step += 1;
      root.style.setProperty("--snow-cap", String(step / STEPS));
    }
    for (const [target, cap] of swept) {
      if (target.isConnected && target.matches(`${BURSTS}:focus-within`)) continue;
      if (!target.isConnected || refill(cap.cells, 1 / STEPS)) clean(target);
      else show(target, cap, `${STEP_MS}ms`);
    }
  }

  root.dataset.snow = "";
  const first = requestAnimationFrame(grow);
  const timer = setInterval(grow, STEP_MS);
  document.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("focusin", focus);
  // Курсор уже стоит в поле, когда снег только начался.
  const typing = document.querySelector<HTMLElement>(`${BURSTS}:focus-within`);
  if (typing) shake(typing);
  return () => {
    clearInterval(timer);
    cancelAnimationFrame(first);
    document.removeEventListener("pointermove", move);
    document.removeEventListener("focusin", focus);
    for (const target of [...swept.keys()]) clean(target);
    delete root.dataset.snow;
    root.style.removeProperty("--snow-cap");
  };
}
