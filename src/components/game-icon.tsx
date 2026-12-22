"use client";

import { useState } from "react";
import { findGame, gameCover, gameTitle } from "@/lib/games";

/** Картинка по ссылке. Пока грузится или если её нет, видно то, что под ней. */
function Art({ src, className = "" }: { src: string; className?: string }) {
  const [state, setState] = useState<"wait" | "ready" | "none">("wait");
  if (state === "none") return null;
  return (
    // Обложки лежат у Steam и Twitch уже нужного размера, пережимать их незачем.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      // Картинка из кэша могла загрузиться раньше, чем React поставил onLoad.
      ref={(image) => {
        if (image?.complete && image.naturalWidth > 0) setState("ready");
      }}
      onLoad={() => setState("ready")}
      onError={() => setState("none")}
      className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${
        state === "ready" ? "" : "opacity-0"
      } ${className}`}
    />
  );
}

function Mark({ name, className }: { name: string; className: string }) {
  const { icon, outline } = findGame(name);
  return icon ? (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={outline ? "none" : "currentColor"}
      stroke={outline ? "currentColor" : "none"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icon} />
    </svg>
  ) : (
    <span className="text-lg font-bold">{gameTitle(name).slice(0, 1).toUpperCase()}</span>
  );
}

/** Маленький значок в строке: кусок обложки, а без неё знак игры. */
export function GameIcon({ name, className = "size-11" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ backgroundColor: findGame(name).color }}
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-control text-white ${className}`}
    >
      <Mark name={name} className="size-3/5" />
      <Art key={name} src={gameCover(name)} className="object-[50%_25%]" />
    </span>
  );
}

/** Обложка игры целиком. Без картинки — карточка в цвете игры с её знаком и названием. */
export function GameCover({ name, className = "" }: { name: string; className?: string }) {
  const { color } = findGame(name);
  return (
    <span
      aria-hidden
      style={{ background: `linear-gradient(160deg, ${color}, #17131f 130%)` }}
      className={`relative flex aspect-2/3 flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl p-3 text-center text-white ${className}`}
    >
      <Mark name={name} className="size-2/5" />
      <span className="line-clamp-2 max-w-full text-sm font-bold break-words">
        {gameTitle(name)}
      </span>
      <Art key={name} src={gameCover(name)} />
      <span className="absolute inset-0 rounded-[inherit] ring-1 ring-white/10 ring-inset" />
    </span>
  );
}

/** Размытая обложка во всю сцену: экран берёт цвета игры. */
export function GameGlow({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-160 overflow-hidden opacity-40 light:opacity-25 blur-3xl saturate-150 [mask-image:radial-gradient(closest-side,#000,transparent)]"
    >
      <Art key={name} src={gameCover(name)} className="scale-110" />
    </span>
  );
}
