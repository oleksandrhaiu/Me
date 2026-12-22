"use client";

import { useState } from "react";
import { GameIcon } from "@/components/game-icon";
import { useToday } from "@/components/today/today-provider";
import { ANY_GAME, GAMES, gameTitle } from "@/lib/games";
import { t } from "@/lib/i18n";

const SHOWN = 6;

/** Во что играл: свои игры одним нажатием или любое название. В форму уходит имя из каталога. */
export function GameField({ game }: { game: string }) {
  const { favoriteGames, recentGames } = useToday().state;
  const [text, setText] = useState(gameTitle(game));
  const all = [
    ...new Set([...recentGames, ...favoriteGames, ANY_GAME, ...GAMES.map(({ name }) => name)]),
  ];
  const same = (name: string) => gameTitle(name).toLowerCase() === text.trim().toLowerCase();
  const name = all.find(same) ?? text;

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="title" value={name} />
      <input
        aria-label={t("Во что играл")}
        placeholder={t("Во что играл")}
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={60}
        autoComplete="off"
        required
        className="field"
      />
      <div className="flex flex-wrap gap-1.5">
        {all.slice(0, SHOWN).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={same(item)}
            onClick={() => setText(gameTitle(item))}
            className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm transition-colors pointer-coarse:min-h-11 ${
              same(item)
                ? "bg-foreground/12 text-foreground"
                : "bg-foreground/5 text-muted hover:text-foreground"
            }`}
          >
            <GameIcon name={item} className="size-6 text-xs" />
            {gameTitle(item)}
          </button>
        ))}
      </div>
    </div>
  );
}
