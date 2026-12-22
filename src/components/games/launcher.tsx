"use client";

import { plural, t } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { GameCover, GameGlow } from "@/components/game-icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { AnimatePresence, motion } from "motion/react";
import { Icon, ICONS } from "@/components/icon";
import { ANY_GAME, GAMES, findGame, gameTitle } from "@/lib/games";
import { withFavorites } from "@/lib/rules/optimistic";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";
import { Shelf } from "./shelf";

const STEP = 5;

/** Запуск игры на одном экране: что, сколько и кнопка. Игра обычно та же, что вчера. */
export function Launcher() {
  const { state, act } = useToday();
  const { favoriteGames, recentGames } = state;
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [game, setGame] = useState(recentGames[0] ?? favoriteGames[0] ?? ANY_GAME);
  // Избранное, потом то, во что играл. Пока ни того ни другого нет — весь каталог.
  const own = [...new Set([...favoriteGames, ...recentGames])];
  const shelf = own.length > 0 ? own : GAMES.map(({ name }) => name);
  if (game && !shelf.includes(game)) shelf.unshift(game);
  const favorite = favoriteGames.includes(game);

  const toggleFavorite = (name: string) => {
    const games = favoriteGames.includes(name)
      ? favoriteGames.filter((item) => item !== name)
      : [...favoriteGames, name];
    act("PUT", "/api/games/favorites", { games }, withFavorites(games));
  };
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
        {/* Название и звезда меняются вместе, плавно и на месте. */}
        <div className="grid h-10 max-w-full place-items-center px-4">
          <AnimatePresence initial={false}>
            <motion.div
              key={game}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="col-start-1 row-start-1 flex max-w-full items-center gap-1"
            >
              <p className="truncate text-xl font-bold">
                {game ? gameTitle(game) : t("Выбери игру")}
              </p>
              {game && (
                <FavoriteButton
                  name={game}
                  favorite={favorite}
                  onToggle={() => toggleFavorite(game)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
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
        className="btn btn-primary btn-lg snow-cap relative"
      >
        {state.focus.active ? t("Сначала заверши фокус") : pending ? t("Запускаем…") : t("Играть")}
      </button>
      {picking && (
        <GamePicker
          selected={game}
          favorites={favoriteGames}
          onFavorite={toggleFavorite}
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

function FavoriteButton({
  name,
  favorite,
  onToggle,
  small = false,
  className = "",
}: {
  name: string;
  favorite: boolean;
  onToggle: () => void;
  /** На обложке: маленький кружок в углу. */
  small?: boolean;
  className?: string;
}) {
  const label = favorite
    ? t("Убрать из избранного: {0}", gameTitle(name))
    : t("В избранное: {0}", gameTitle(name));
  // Маленькая звезда лежит на обложке, на тёмном кружке: её цвета от темы не зависят.
  const tone = small
    ? favorite
      ? "text-[#fbbf24]"
      : "text-white/70 hover:text-white"
    : favorite
      ? "text-amber"
      : "text-foreground/70 hover:text-foreground";
  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className={`grid shrink-0 place-items-center rounded-full transition ${
        small ? "size-7" : "size-8 hover:bg-foreground/8"
      } ${tone} ${className}`}
    >
      <motion.svg
        aria-hidden
        viewBox="0 0 16 16"
        className={small ? "size-3.5" : "size-4"}
        initial={false}
        animate={{ scale: favorite ? [1, 1.35, 1] : 1 }}
        transition={{ duration: 0.3 }}
        fill={favorite ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        style={favorite ? { filter: "drop-shadow(0 0 4px rgb(255 190 80 / 0.6))" } : undefined}
      >
        <path d={ICONS.star} />
      </motion.svg>
    </button>
  );
}

/** Все игры: поиск, избранное звёздочкой, своя игра, если её нет в списке. */
function GamePicker({
  selected,
  favorites,
  onFavorite,
  onPick,
  onClose,
}: {
  selected: string;
  favorites: string[];
  onFavorite: (name: string) => void;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const { recentGames } = useToday().state;
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const all = [...new Set([...favorites, ...recentGames, ...GAMES.map(({ name }) => name)])];
  const names = all.filter((name) => gameTitle(name).toLowerCase().includes(typed.toLowerCase()));
  const isNew = typed && !all.some((name) => gameTitle(name).toLowerCase() === typed.toLowerCase());

  return (
    <Modal wide title={t("Во что играем")} onClose={onClose}>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (typed) onPick(isNew ? typed : names[0]);
        }}
        aria-label={t("Найти игру")}
        placeholder={t("Найти игру или вписать свою")}
        maxLength={60}
        className="field mt-4"
      />
      {isNew && (
        <button
          type="button"
          onClick={() => onPick(typed)}
          className="row-line mt-2 flex w-full items-center gap-3 rounded-control px-3 py-3 text-left transition-colors hover:bg-foreground/5"
        >
          <Icon path={ICONS.plus} className="size-5 text-primary" />
          <span className="min-w-0 flex-1 truncate">{t("Своя игра: «{0}»", typed)}</span>
        </button>
      )}
      <ul className="-mx-1 mt-3 grid max-h-[min(34rem,62dvh)] auto-rows-min grid-cols-3 gap-3 sm:grid-cols-4 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]">
        {names.map((name) => (
          <li key={name} className="group/card relative">
            <button
              type="button"
              aria-pressed={selected === name}
              onClick={() => onPick(name)}
              title={gameTitle(name)}
              className="block w-full rounded-2xl transition duration-200 active:scale-95 aria-pressed:ring-3 aria-pressed:ring-primary pointer-fine:hover:-translate-y-0.5 pointer-fine:hover:shadow-xl pointer-fine:hover:shadow-shade/50 pointer-fine:hover:brightness-110"
            >
              <span className="sr-only">{gameTitle(name)}</span>
              <GameCover name={name} className="w-full" />
            </button>
            <FavoriteButton
              name={name}
              favorite={favorites.includes(name)}
              onToggle={() => onFavorite(name)}
              small
              className={`absolute top-1.5 right-1.5 bg-black/55 backdrop-blur-md transition-opacity ${
                favorites.includes(name)
                  ? ""
                  : "opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
              }`}
            />
          </li>
        ))}
      </ul>
      {names.length === 0 && !isNew && (
        <p className="py-6 text-center text-muted">{t("Ничего не нашлось")}</p>
      )}
    </Modal>
  );
}
