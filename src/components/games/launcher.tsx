"use client";

import { plural, t } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { GameCover, GameGlow } from "@/components/game-icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { GAMES, findGame, gameTitle } from "@/lib/games";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";
import { Shelf } from "./shelf";

const STEP = 5;

/** Запуск игры на одном экране: что, сколько и кнопка. Игра обычно та же, что вчера. */
export function Launcher() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [game, setGame] = useState(state.recentGames[0] ?? "");
  // Сначала то, во что играл. Вписанная сейчас игра встаёт первой.
  const shelf = [...new Set([...state.recentGames, ...GAMES.map(({ name }) => name)])];
  if (game && !shelf.includes(game)) shelf.unshift(game);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(60);
  // Остаток мог уменьшиться, пока экран открыт.
  const minutes = Math.min(picked, remainingMinutes);

  const { matchMinutes } = findGame(game);
  const matches = matchMinutes ? Math.floor(minutes / matchMinutes) : null;

  async function play(event: FormEvent) {
    event.preventDefault();
    await run("POST", "/api/session/start", { game, minutes });
  }

  const bank = state.mode === "weekend" ? state.weekendBankMinutes : 0;
  const least = Math.min(MIN_PLAY_MINUTES, remainingMinutes);

  return (
    <form
      onSubmit={play}
      aria-label={t("Запуск игры")}
      className="flex w-full flex-col items-center gap-7 text-center"
    >
      {game && <GameGlow name={game} />}
      <div className="relative flex w-full flex-col items-center">
        <Shelf names={shelf} selected={game} onPick={setGame} onMore={() => setPicking(true)} />
        <p className="max-w-full truncate px-4 text-xl font-bold">
          {game ? gameTitle(game) : t("Выбери игру")}
        </p>
      </div>
      <p className="relative text-6xl leading-none font-extrabold tabular-nums">
        {formatDuration(minutes)}
      </p>
      <div className="relative w-full max-w-sm">
        <input
          type="range"
          aria-label={t("Время игры")}
          aria-valuetext={formatDuration(minutes)}
          min={least}
          max={remainingMinutes}
          value={minutes}
          onChange={(event) => {
            const value = Number(event.target.value);
            // Края доступны точно, между ними шаг в пять минут.
            setPicked(
              value >= remainingMinutes
                ? remainingMinutes
                : Math.max(least, Math.round(value / STEP) * STEP),
            );
          }}
          onKeyDown={(event) => {
            const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
            if (!by) return;
            event.preventDefault();
            const next = (Math.round(minutes / STEP) + by) * STEP;
            setPicked(Math.min(remainingMinutes, Math.max(least, next)));
          }}
          style={{
            backgroundSize: `${remainingMinutes > least ? ((minutes - least) / (remainingMinutes - least)) * 100 : 100}% 100%`,
          }}
          className="slider"
        />
        <p className={`mt-2 text-sm ${matches === 0 ? "text-glow" : "text-muted"}`}>
          {matches === 0
            ? t("Матч идёт около {0}, можно не успеть", formatDuration(matchMinutes!))
            : matches !== null
              ? t("Хватит примерно на {0}", plural(matches, "матч|матча|матчей"))
              : t("Доступно {0}", formatDuration(remainingMinutes))}
        </p>
        {bank > 0 && (
          <p className="mt-1 text-sm text-muted">
            {t("Вместе с банком выходных: {0}", formatDuration(bank))}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!game || pending || state.focus.active !== null}
        className="btn btn-primary relative rounded-full px-14 py-3.5 text-lg shadow-lg shadow-primary/25"
      >
        {state.focus.active ? t("Сначала заверши фокус") : pending ? t("Запускаем…") : t("Играть")}
      </button>
      {picking && (
        <GamePicker
          selected={game}
          onPick={(name) => {
            setGame(name);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </form>
  );
}

function GamePicker({
  selected,
  onPick,
  onClose,
}: {
  selected: string;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const { recentGames } = useToday().state;
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const names = [...new Set([...recentGames, ...GAMES.map(({ name }) => name)])].filter((name) =>
    gameTitle(name).toLowerCase().includes(typed.toLowerCase()),
  );
  const isNew =
    typed && !names.some((name) => gameTitle(name).toLowerCase() === typed.toLowerCase());
  const options = isNew ? [typed, ...names] : names;

  return (
    <Modal title={t("Во что играем")} onClose={onClose}>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (typed) onPick(options[0]);
        }}
        aria-label={t("Найти игру")}
        placeholder={t("Найти или вписать свою")}
        maxLength={60}
        className="field mt-4"
      />
      <ul className="-mx-1 mt-3 grid h-96 auto-rows-min grid-cols-3 gap-2.5 p-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {options.map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={selected === name}
              onClick={() => onPick(name)}
              title={gameTitle(name)}
              className="block w-full rounded-2xl transition active:scale-95 aria-pressed:ring-3 aria-pressed:ring-primary pointer-fine:hover:brightness-115"
            >
              <span className="sr-only">{gameTitle(name)}</span>
              <GameCover name={name} className="w-full" />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
