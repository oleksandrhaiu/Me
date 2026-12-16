"use client";

import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/shell/screen";
import { DIFFICULTY } from "@/components/today/difficulty";
import { formatCountdown, formatDuration, formatShortDay } from "@/components/today/format";
import { focusable } from "@/components/today/lists";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { MAX_FOCUS_MINUTES, breakMinutes, focusSeconds } from "@/lib/rules/focus";
import {
  withDistraction,
  withFocusPaused,
  withFocusResumed,
  withFocusStarted,
  withoutFocus,
} from "@/lib/rules/optimistic";
import { MIN_FOCUS_MINUTES } from "@/lib/rules/points";
import { BreakTimer } from "./break-timer";
import { Presets } from "./presets";
import { Records } from "./records";

const PRESETS = [10, 25, 50];
const RADIUS = 46;
const LENGTH = 2 * Math.PI * RADIUS;

export function FocusScreen() {
  const { state, act } = useToday();
  const now = useServerNow();
  const { active, pomodoros } = state.focus;
  const open = focusable(state.tasks, state.dayDate);
  const [mode, setMode] = useState<"pomodoro" | "stopwatch">("pomodoro");
  const [minutes, setMinutes] = useState<number | null>(25);
  const [picked, setPicked] = useState(0);
  const [taskId, setTaskId] = useState<string | null>(null);

  const current = active ? active.taskId : taskId;
  const task = state.tasks.find((item) => item.id === current);
  const planned = active ? active.plannedMinutes : mode === "pomodoro" ? minutes : null;
  const seconds = active ? focusSeconds(active, now) : 0;
  const shown = planned === null ? seconds : planned * 60 - seconds;
  const fraction = planned ? seconds / (planned * 60) : (seconds % 3600) / 3600;
  const valid = planned === null ? mode === "stopwatch" : planned >= 1 && planned <= MAX_FOCUS_MINUTES;

  const begin = (target: string | null, length: number | null, title: string | null = null) => {
    const id = crypto.randomUUID();
    act(
      "POST",
      "/api/focus",
      { action: "start", id, taskId: target, title, plannedMinutes: length },
      withFocusStarted(id, target, length, now, title),
    );
  };
  // Задачу могли закрыть после выбора.
  const start = () => begin(open.some((item) => item.id === taskId) ? taskId : null, planned);

  function note(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("text")).trim();
    if (!text) return;
    act("POST", "/api/focus", { action: "distraction", text }, withDistraction(text));
    form.reset();
  }

  return (
    <Screen title="Фокус">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-label="Таймер" className="card flex flex-col items-center gap-6 p-6">
          {!active && (
            <div role="group" aria-label="Вид таймера" className="flex gap-1 rounded-control bg-white/5 p-1">
              {(["pomodoro", "stopwatch"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={mode === kind}
                  onClick={() => setMode(kind)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-bold transition-colors ${
                    mode === kind ? "bg-primary text-background" : "text-muted hover:text-foreground"
                  }`}
                >
                  {kind === "pomodoro" ? "Помодоро" : "Секундомер"}
                </button>
              ))}
            </div>
          )}

          <div className="relative size-64 text-primary">
            <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="3" className="stroke-white/8" />
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={LENGTH}
                strokeDashoffset={LENGTH * (1 - fraction)}
                opacity={fraction > 0 ? 1 : 0}
                className="transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-foreground">
              <p className="font-mono text-5xl font-bold tabular-nums">
                {formatCountdown(Math.max(0, shown) * 1000)}
              </p>
              {active && (
                <p className="text-sm text-muted">{active.resumedAt ? "Идёт фокус" : "Пауза"}</p>
              )}
            </div>
          </div>

          {active ? (
            <>
              <p className="max-w-full truncate font-bold">{task?.title ?? active.title ?? "Без задачи"}</p>
              <div className="flex w-full max-w-sm gap-2">
                <button
                  type="button"
                  onClick={() =>
                    active.resumedAt
                      ? act("POST", "/api/focus", { action: "pause" }, withFocusPaused(now))
                      : act("POST", "/api/focus", { action: "resume" }, withFocusResumed(now))
                  }
                  className="btn btn-primary flex-1 py-3"
                >
                  {active.resumedAt ? "Пауза" : "Продолжить"}
                </button>
                <button
                  type="button"
                  onClick={() => act("POST", "/api/focus", { action: "finish" }, withoutFocus)}
                  className="btn flex-1 py-3"
                >
                  Завершить
                </button>
              </div>
              <form onSubmit={note} className="w-full max-w-sm">
                <input
                  name="text"
                  aria-label="Отвлекающая мысль"
                  placeholder="Записать мысль и вернуться к делу"
                  maxLength={200}
                  autoComplete="off"
                  className="field"
                />
              </form>
              {active.distractions.length > 0 && (
                <ul className="w-full max-w-sm list-inside list-disc text-sm break-words text-muted">
                  {active.distractions.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              {mode === "pomodoro" && (
                <div className="flex w-full max-w-sm gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={minutes === preset}
                      onClick={() => {
                        setMinutes(preset);
                        setPicked(picked + 1);
                      }}
                      className={`btn flex-1 px-2 ${minutes === preset ? "btn-primary" : ""}`}
                    >
                      {formatDuration(preset)}
                    </button>
                  ))}
                  <DurationInput
                    key={picked}
                    label="Своё время фокуса"
                    defaultMinutes={minutes ?? 0}
                    onMinutes={setMinutes}
                    className="field w-24 flex-none text-center font-mono"
                  />
                </div>
              )}
              <button
                type="button"
                disabled={!valid || state.session !== null}
                onClick={start}
                className="btn btn-primary w-full max-w-sm py-3 text-lg"
              >
                {state.session ? "Сначала заверши игру" : "Начать"}
              </button>
              {pomodoros > 0 && (
                <BreakTimer key={pomodoros} minutes={breakMinutes(pomodoros)} />
              )}
            </>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section aria-label="Сегодня в фокусе" className="card flex flex-col gap-3 p-5">
            <p className="flex items-baseline justify-between gap-4">
              <span className="font-bold">Сегодня</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatDuration(state.points.focusMinutes)}
              </span>
            </p>
            <ProgressBar
              label="Фокус за день"
              value={state.points.focusMinutes / MIN_FOCUS_MINUTES}
              className="bg-primary"
            />
            <p className="text-sm text-muted">
              Цель на день {formatDuration(MIN_FOCUS_MINUTES)} · помодоро {pomodoros}
            </p>
          </section>

          {!active && (
            <section aria-label="Над чем работать" className="card flex flex-col gap-1 p-3">
              <h2 className="px-2 py-1 font-bold">Над чем работать</h2>
              <div className="pane flex max-h-72 flex-col gap-1 overflow-y-auto">
              {[null, ...open].map((item) => (
                <button
                  key={item?.id ?? "free"}
                  type="button"
                  aria-pressed={(task?.id ?? null) === (item?.id ?? null)}
                  onClick={() => setTaskId(item?.id ?? null)}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-control px-3 py-2.5 text-left transition-colors ${
                    (task?.id ?? null) === (item?.id ?? null) ? "bg-primary/15" : "hover:bg-white/5"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{item?.title ?? "Без задачи"}</span>
                    {item && item.day !== state.dayDate && (
                      <span className="block text-xs text-muted">
                        {formatShortDay(item.day, state.dayDate)}
                      </span>
                    )}
                  </span>
                  <span
                    className={`shrink-0 text-xs font-bold ${item ? DIFFICULTY[item.difficulty].tone : "text-muted"}`}
                  >
                    {item ? DIFFICULTY[item.difficulty].label : "как лёгкое"}
                  </span>
                </button>
              ))}
              </div>
            </section>
          )}
          <Presets
            onStart={
              active || state.session
                ? null
                : (preset) => begin(null, preset.minutes, preset.title)
            }
          />
          <Records />
        </div>
      </div>
    </Screen>
  );
}
