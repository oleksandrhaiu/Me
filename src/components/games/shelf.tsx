"use client";

import { t } from "@/lib/i18n";
import { useEffect, useRef } from "react";
import { GameCover } from "@/components/game-icon";
import { Icon, ICONS } from "@/components/icon";
import { LightBorder } from "@/components/light-border";
import { gameTitle } from "@/lib/games";

/** Полка с обложками: выбранная крупнее и по центру, остальные по бокам. */
export function Shelf({
  names,
  selected,
  onPick,
  onMore,
}: {
  names: string[];
  selected: string;
  onPick: (name: string) => void;
  onMore: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    const shelf = ref.current;
    const item = shelf?.querySelector<HTMLElement>("[aria-checked=true]");
    if (!shelf || !item) return;
    shelf.scrollTo({
      left: item.offsetLeft + item.offsetWidth / 2 - shelf.clientWidth / 2,
      behavior: moved.current ? "smooth" : "instant",
    });
    moved.current = true;
  }, [selected]);

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={t("Во что играем")}
      onKeyDown={(event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = names[names.indexOf(selected) + step];
        if (!next) return;
        onPick(next);
        const items = event.currentTarget.querySelectorAll<HTMLElement>("[role=radio]");
        items[names.indexOf(next)]?.focus({ preventScroll: true });
      }}
      // Отступы по краям: первую и последнюю обложку тоже видно по центру.
      className="relative flex w-full items-center gap-1 overflow-x-auto px-[calc(50%-5.5rem)] py-6 [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)] [scrollbar-width:none]"
    >
      {names.map((name, index) => {
        const current = name === selected;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={current}
            aria-label={gameTitle(name)}
            title={gameTitle(name)}
            tabIndex={current || (!names.includes(selected) && index === 0) ? 0 : -1}
            onClick={() => onPick(name)}
            className={`relative isolate shrink-0 rounded-2xl transition-[width,opacity,filter] duration-300 ease-out ${
              current
                ? "w-44 shadow-2xl shadow-black/60"
                : "mx-1.5 w-28 opacity-55 saturate-75 hover:opacity-100 hover:saturate-100"
            }`}
          >
            {current && <LightBorder />}
            <GameCover name={name} className="w-full" />
          </button>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        className="mx-1.5 flex aspect-2/3 w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-white/6 text-sm font-semibold text-muted transition-colors hover:bg-white/10 hover:text-foreground"
      >
        <Icon path={ICONS.plus} className="size-6" />
        {t("Другая")}
      </button>
    </div>
  );
}
