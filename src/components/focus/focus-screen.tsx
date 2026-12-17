"use client";

import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { Segments } from "@/components/segments";
import { Screen } from "@/components/shell/screen";
import { DifficultyMark } from "@/components/today/difficulty";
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
import type { TodayTask } from "@/lib/today/types";
import { BreakTimer } from "./break-timer";
import { Presets } from "./presets";
import { Timeline } from "./timeline";

const MODES = [
  { key: "pomodoro", label: "Помодоро" },
  { key: "stopwatch", label: "Секундомер" },
] as const;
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
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem]">
        <section
          aria-label="Таймер"
          className="relative flex flex-col items-center gap-7 py-4 lg:min-h-[calc(100dvh-11rem)] lg:justify-center"
        >
          <div
            aria-hidden
            className={`pointer-events-none absolute top-1/2 left-1/2 size-120 max-w-full -translate-x-1/2 -translate-y-2/3 rounded-full blur-3xl transition-colors duration-1000 ${
              active?.resumedAt ? "bg-primary/25" : "bg-primary/10"
            }`}
          />
          {!active && (
            <Segments label="Вид таймера" options={MODES} value={mode} onChange={setMode} className="rounded-full" />
          )}

          <div className="relative size-72 max-w-full">
            <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90 overflow-visible">
              <defs>
                <linearGradient id="focus-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="var(--color-glow)" />
                  <stop offset="1" stopColor="var(--color-primary)" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="1.5" className="stroke-white/10" />
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke="url(#focus-ring)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={LENGTH}
                strokeDashoffset={LENGTH * (1 - fraction)}
                opacity={fraction > 0 ? 1 : 0}
                className="transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
              <p className="font-mono text-6xl font-bold tracking-tight tabular-nums">
                {formatCountdown(Math.max(0, shown) * 1000)}
              </p>
              {active && (
                <p className="text-sm text-muted">{active.resumedAt ? "Идёт фокус" : "Пауза"}</p>
              )}
              {!active && mode === "pomodoro" && (
                <div className="flex items-center gap-1">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-label={formatDuration(preset)}
                      aria-pressed={minutes === preset}
                      onClick={() => {
                        setMinutes(preset);
                        setPicked(picked + 1);
                      }}
                      className="rounded-full px-2.5 py-1 text-sm font-bold text-muted tabular-nums transition-colors hover:text-foreground aria-pressed:bg-primary/25 aria-pressed:text-foreground"
                    >
                      {preset}
                    </button>
                  ))}
                  <DurationInput
                    key={picked}
                    label="Своё время фокуса"
                    defaultMinutes={minutes ?? 0}
                    onMinutes={setMinutes}
                    className="w-18 rounded-full bg-white/5 px-2 py-1 text-center text-sm outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              )}
            </div>
          </div>

          {active ? (
            <div className="relative flex w-full max-w-sm flex-col items-center gap-5">
              <p className="max-w-full truncate text-lg font-bold">
                {task?.title ?? active.title ?? "Без задачи"}
              </p>
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() =>
                    active.resumedAt
                      ? act("POST", "/api/focus", { action: "pause" }, withFocusPaused(now))
                      : act("POST", "/api/focus", { action: "resume" }, withFocusResumed(now))
                  }
                  className="btn btn-primary flex-1 rounded-full py-3"
                >
                  {active.resumedAt ? "Пауза" : "Продолжить"}
                </button>
                <button
                  type="button"
                  onClick={() => act("POST", "/api/focus", { action: "finish" }, withoutFocus)}
                  className="btn flex-1 rounded-full py-3"
                >
                  Завершить
                </button>
              </div>
              <form onSubmit={note} className="w-full">
                <input
                  name="text"
                  aria-label="Отвлекающая мысль"
                  placeholder="Записать мысль и вернуться к делу"
                  maxLength={200}
                  autoComplete="off"
                  className="w-full border-b border-white/10 bg-transparent py-2.5 text-center outline-none placeholder:text-muted focus:border-primary"
                />
              </form>
              {active.distractions.length > 0 && (
                <ul className="flex w-full flex-col gap-1 text-center text-sm break-words text-muted">
                  {active.distractions.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="relative flex w-full flex-col items-center gap-5">
              <TaskPicker
                tasks={open}
                value={open.some((item) => item.id === taskId) ? taskId : null}
                today={state.dayDate}
                onChange={setTaskId}
              />
              <button
                type="button"
                disabled={!valid || state.session !== null}
                onClick={start}
                className="btn btn-primary rounded-full px-14 py-3.5 text-lg shadow-lg shadow-primary/25"
              >
                {state.session ? "Сначала заверши игру" : "Начать"}
              </button>
              {pomodoros > 0 && <BreakTimer key={pomodoros} minutes={breakMinutes(pomodoros)} />}
              <Presets
                onStart={
                  state.session ? null : (preset) => begin(null, preset.minutes, preset.title)
                }
              />
            </div>
          )}
        </section>
        <Timeline />
      </div>
    </Screen>
  );
}

/** Над чем работать. Можно и без дела, тогда время считается как лёгкое. */
function TaskPicker({
  tasks,
  value,
  today,
  onChange,
}: {
  tasks: TodayTask[];
  value: string | null;
  today: string;
  onChange: (id: string | null) => void;
}) {
  const selected = tasks.find(({ id }) => id === value);
  return (
    <Menu
      wide
      label={`Над чем работать: ${selected?.title ?? "без задачи"}`}
      trigger={
        <>
          <span className="max-w-64 truncate text-base text-foreground">
            {selected?.title ?? "Над чем работать"}
          </span>
          <Icon path={ICONS.next} className="size-3.5 rotate-90" />
        </>
      }
    >
      {(close) => (
        <div className="flex max-h-72 flex-col overflow-y-auto overscroll-contain">
          {[null, ...tasks].map((item) => (
            <MenuItem
              key={item?.id ?? "free"}
              selected={(item?.id ?? null) === value}
              onSelect={() => {
                onChange(item?.id ?? null);
                close();
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{item?.title ?? "Без задачи"}</span>
                {item && item.day !== today && (
                  <span className="block text-xs font-normal text-muted">
                    {formatShortDay(item.day, today)}
                  </span>
                )}
              </span>
              {item && <DifficultyMark difficulty={item.difficulty} />}
            </MenuItem>
          ))}
        </div>
      )}
    </Menu>
  );
}
