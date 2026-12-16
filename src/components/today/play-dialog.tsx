"use client";

import { useCallback, useState } from "react";
import { DurationInput } from "@/components/duration-input";
import { GameIcon } from "@/components/game-icon";
import { Modal } from "@/components/modal";
import { GAMES, findGame } from "@/lib/games";
import { MIN_PLAY_MINUTES, MOTIVES, type Motive } from "@/lib/rules/play";
import { formatDuration } from "./format";
import { Relax } from "./relax";
import { useAction, useToday } from "./today-provider";
import { UrgeScale } from "./urge-scale";

const PAUSE_SECONDS = 60;
const QUICK_MINUTES = [30, 60, 90, 120];

const SUPPORT: Partial<Record<Motive, string>> = {
  escape: "Игра поставит проблему на паузу, но не решит её. Может, сначала один маленький шаг?",
  boredom: "Скука проходит и от прогулки, и от разговора. Игра никуда не денется.",
  habit: "Хорошо, что это заметно. Сейчас можно выбрать заново.",
};

/** Вход в игру: что и сколько, зачем, минута паузы и решение. */
export function PlayDialog({ onClose }: { onClose: () => void }) {
  const { state, act, showToast } = useToday();
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [step, setStep] = useState<"game" | "why" | "pause">("game");
  const [game, setGame] = useState(state.recentGames[0] ?? "");
  const [query, setQuery] = useState("");
  const [minutes, setMinutes] = useState<number | null>(Math.min(60, remainingMinutes));
  const [picked, setPicked] = useState(0);
  const [motive, setMotive] = useState<Motive | null>(null);
  const [urge, setUrge] = useState(5);
  const [rested, setRested] = useState(false);
  const finishPause = useCallback(() => setRested(true), []);

  const typed = query.trim();
  const names = [...new Set([...state.recentGames, ...GAMES.map(({ name }) => name)])].filter(
    (name) => name.toLowerCase().includes(typed.toLowerCase()),
  );
  const isNew = typed && !names.some((name) => name.toLowerCase() === typed.toLowerCase());
  const options = isNew ? [typed, ...names] : names;

  const { matchMinutes } = findGame(game);
  const matches = matchMinutes && minutes ? Math.floor(minutes / matchMinutes) : null;
  const fits =
    minutes !== null &&
    minutes >= Math.min(MIN_PLAY_MINUTES, remainingMinutes) &&
    minutes <= remainingMinutes;

  async function play() {
    if (await run("POST", "/api/session/start", { game, minutes, motive, urge })) onClose();
  }

  function decline() {
    act("POST", "/api/urges", { intensity: urge, motive, action: "pause", resisted: true });
    showToast({
      id: "declined",
      title: "Это твоё решение, и оно сильное",
      body: "Заработанное время осталось на сегодня",
    });
    onClose();
  }

  return (
    <Modal
      title={step === "game" ? "Во что играем?" : step === "why" ? "Зачем сейчас?" : "Минута паузы"}
      onClose={onClose}
    >
      {step === "game" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setStep("why");
          }}
          className="mt-4 flex flex-col gap-4"
        >
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Найти игру"
            placeholder="Найти или вписать свою"
            maxLength={60}
            className="field"
          />
          <ul className="-mx-1 grid max-h-64 grid-cols-3 gap-1 overflow-y-auto p-1">
            {options.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-pressed={game === name}
                  onClick={() => setGame(name)}
                  className={`flex size-full flex-col items-center gap-1.5 rounded-control p-2 text-center text-xs font-semibold transition-colors active:scale-95 ${
                    game === name ? "bg-primary/20 ring-2 ring-primary" : "hover:bg-white/5"
                  }`}
                >
                  <GameIcon name={name} />
                  <span className="line-clamp-2 break-words">{name}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2">
            <p className="flex items-baseline justify-between text-sm font-bold">
              Сколько времени
              <span className="text-muted">доступно {formatDuration(remainingMinutes)}</span>
            </p>
            <div className="flex gap-2">
              {QUICK_MINUTES.filter((quick) => quick <= remainingMinutes).map((quick) => (
                <button
                  key={quick}
                  type="button"
                  aria-pressed={minutes === quick}
                  onClick={() => {
                    setMinutes(quick);
                    setPicked(picked + 1);
                  }}
                  className={`btn flex-1 px-1 text-sm ${minutes === quick ? "btn-primary" : ""}`}
                >
                  {formatDuration(quick)}
                </button>
              ))}
            </div>
            <DurationInput
              // Быстрый выбор подставляет в поле новое значение.
              key={picked}
              label="Время игры"
              defaultMinutes={minutes ?? 0}
              onMinutes={setMinutes}
            />
            <p className={`text-sm ${fits && matches !== 0 ? "text-muted" : "text-danger"}`}>
              {minutes === null
                ? "Например: 90м, 1,5ч или 1ч30м"
                : !fits
                  ? minutes > remainingMinutes
                    ? `Больше, чем заработано: ${formatDuration(remainingMinutes)}`
                    : `Минимум ${formatDuration(MIN_PLAY_MINUTES)}`
                  : matches === 0
                    ? `Матч длится около ${formatDuration(matchMinutes!)}, можешь не успеть`
                    : matches !== null
                      ? `${formatDuration(minutes)}. Матчей примерно: ${matches}`
                      : formatDuration(minutes)}
            </p>
          </div>
          <button type="submit" disabled={!game || !fits} className="btn btn-primary py-3">
            Дальше
          </button>
        </form>
      )}

      {step === "why" && (
        <div className="mt-4 flex flex-col gap-5">
          <div role="group" aria-label="Причина" className="grid grid-cols-2 gap-2">
            {(Object.keys(MOTIVES) as Motive[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={motive === key}
                onClick={() => setMotive(key)}
                className={`btn px-3 py-3 text-sm ${motive === key ? "btn-primary" : ""}`}
              >
                {MOTIVES[key]}
              </button>
            ))}
          </div>
          <UrgeScale label="Насколько сильно тянет" value={urge} onChange={setUrge} />
          <button
            type="button"
            disabled={!motive}
            onClick={() => setStep("pause")}
            className="btn btn-primary py-3"
          >
            Дальше
          </button>
        </div>
      )}

      {step === "pause" && (
        <div className="mt-2 flex flex-col gap-3">
          <Relax seconds={PAUSE_SECONDS} onDone={finishPause} />
          {motive && SUPPORT[motive] && (
            <p className="text-center text-sm text-muted">{SUPPORT[motive]}</p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button type="button" onClick={decline} className="btn btn-primary py-3">
            Не сейчас
          </button>
          <button
            type="button"
            disabled={!rested || pending}
            onClick={play}
            className="btn py-3 text-sm"
          >
            {pending ? "Запускаем…" : `Играть ${formatDuration(minutes ?? 0)}`}
          </button>
        </div>
      )}
    </Modal>
  );
}
