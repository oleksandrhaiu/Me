"use client";

import { useEffect, useRef } from "react";

/** Мышь задержалась на кнопке. Следующая подсказка рядом выходит сразу: человек уже читает их. */
const WAIT = 450;
const WARM = 350;
const GAP = 6;
const EDGE = 8;

/**
 * Одна подсказка на всё приложение. Пишем обычный title, а показываем своё: системная выскакивает рывком
 * и в чужом цвете. Пока мышь на кнопке, title снят, чтобы не вышли обе. Пальцу подсказки не показываем.
 */
export function Tips() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = ref.current;
    if (!tip) return;
    let owner: HTMLElement | null = null;
    let text = "";
    let timer = 0;
    let shown = false;
    let hiddenAt = 0;

    const take = (target: HTMLElement) => {
      text = target.title;
      target.removeAttribute("title");
    };
    const show = () => {
      if (!owner?.isConnected || !text) return;
      tip.textContent = text;
      // Заново в верхний слой: иначе подсказка осталась бы под открытым окном.
      tip.hidePopover?.();
      tip.showPopover?.();
      const at = owner.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = tip;
      const left = at.left + at.width / 2 - width / 2;
      const under = at.bottom + GAP + height + EDGE <= innerHeight;
      tip.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - width - EDGE))}px`;
      tip.style.top = `${under ? at.bottom + GAP : at.top - GAP - height}px`;
      tip.dataset.on = "";
      shown = true;
    };
    const hide = () => {
      clearTimeout(timer);
      if (shown) hiddenAt = performance.now();
      shown = false;
      delete tip.dataset.on;
    };
    const release = () => {
      hide();
      if (owner && text && !owner.title) owner.title = text;
      owner = null;
      text = "";
    };

    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target instanceof Element ? event.target : null;
      if (owner && target && owner.contains(target)) {
        const closer = target.closest<HTMLElement>("[title]");
        // Нажали, и подпись сменилась («Скрыть» стало «Показать»): берём новую.
        if (closer === owner) return take(owner);
        if (!closer || !owner.contains(closer)) return;
      }
      const next = target?.closest<HTMLElement>("[title]") ?? null;
      if (next === owner) return;
      const warm = shown || performance.now() - hiddenAt < WARM;
      release();
      if (!(next instanceof HTMLElement) || !next.title) return;
      owner = next;
      take(next);
      timer = window.setTimeout(show, warm ? 0 : WAIT);
    };
    const onOut = (event: PointerEvent) => {
      // Мышь ушла из окна браузера.
      if (!event.relatedTarget) release();
    };

    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    const quiet = ["pointerdown", "keydown", "wheel"] as const;
    for (const name of quiet) window.addEventListener(name, hide, { capture: true, passive: true });
    return () => {
      release();
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      for (const name of quiet) window.removeEventListener(name, hide, true);
    };
  }, []);

  // Название кнопки читалке уже дал aria-label, повторять его не нужно.
  return <div ref={ref} popover="manual" aria-hidden className="tip" />;
}
