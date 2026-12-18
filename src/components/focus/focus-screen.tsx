"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { Dial, DialValue } from "@/components/dial";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { Segments } from "@/components/segments";
import { SplitScreen } from "@/components/shell/screen";
import { DifficultyMark } from "@/components/today/difficulty";
import {
  formatCountdown,
  formatDuration,
  formatShortDay,
  formatTime,
} from "@/components/today/format";
import { focusable } from "@/components/today/lists";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { breakMinutes, focusSeconds } from "@/lib/rules/focus";
import {
  withDistraction,
  withFocusPaused,
  withFocusResumed,
  withFocusStarted,
  withFocusTask,
  withoutFocus,
} from "@/lib/rules/optimistic";
import type { FocusPreset, TodayTask } from "@/lib/today/types";
import { BreakTimer } from "./break-timer";
import { FocusHistory } from "./focus-history";
import { Presets } from "./presets";

const MODES = [
  {
    key: "pomodoro",
    get label() {
      return t("Помодоро");
    },
  },
  {
    key: "stopwatch",
    get label() {
      return t("Секундомер");
    },
  },
] as const;
/** Полный круг и шаг. Для времени длиннее или точнее есть свои таймеры. */
const DIAL_MINUTES = 120;
const STEP = 5;

export function FocusScreen() {
  const { state, act } = useToday();
  const now = useServerNow();
  const { active, pomodoros } = state.focus;
  const open = focusable(state.tasks, state.dayDate);
  const [mode, setMode] = useState<"pomodoro" | "stopwatch">("pomodoro");
  const [minutes, setMinutes] = useState(25);
  const [taskId, setTaskId] = useState<string | null>(null);
  // Свой таймер сначала только подставляет время и название, запускает «Начать».
  const [preset, setPreset] = useState<FocusPreset | null>(null);

  const current = active ? active.taskId : taskId;
  const task = state.tasks.find((item) => item.id === current);
  const planned = active ? active.plannedMinutes : mode === "pomodoro" ? minutes : null;
  const seconds = active ? focusSeconds(active, now) : 0;
  const shown = planned === null ? seconds : planned * 60 - seconds;
  // Круг один и тот же до старта и после: выбранные минуты тают до нуля.
  const arc =
    planned !== null
      ? Math.max(0, shown) / 60 / Math.max(DIAL_MINUTES, planned)
      : (seconds % 3600) / 3600;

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
  const start = () =>
    begin(open.some((item) => item.id === taskId) ? taskId : null, planned, preset?.title ?? null);
  // Во время фокуса дело можно сменить: если начал, а над чем — понял потом.
  // «Без задачи» — действительно без: и без названия своего таймера, время остаётся.
  const pickTask = (id: string | null) => {
    if (active) return act("POST", "/api/focus", { action: "task", taskId: id }, withFocusTask(id));
    setTaskId(id);
    if (id === null) setPreset(null);
  };
  const choices =
    active?.taskId && task && !open.some(({ id }) => id === task.id) ? [task, ...open] : open;

  return (
    <SplitScreen title={t("Фокус")} side={<FocusHistory />}>
      {!active && (
        <Segments
          label={t("Вид таймера")}
          options={MODES}
          value={mode}
          onChange={setMode}
          className="rounded-full"
        />
      )}

      <TaskPicker
        tasks={choices}
        value={choices.some((item) => item.id === current) ? (current ?? null) : null}
        free={(active ? active.title : preset?.title) ?? null}
        today={state.dayDate}
        onChange={pickTask}
      />

      <Dial
        length={arc}
        lively={active?.resumedAt != null}
        slider={
          active || mode === "stopwatch"
            ? undefined
            : {
                label: t("Время фокуса"),
                text: formatDuration(minutes),
                value: minutes,
                min: STEP,
                max: Math.max(DIAL_MINUTES, minutes),
                step: STEP,
                onChange: (value) => {
                  setMinutes(value);
                  setPreset(null);
                },
              }
        }
      >
        {active || mode === "stopwatch" ? (
          <>
            <DialValue>{formatCountdown(Math.max(0, shown) * 1000)}</DialValue>
            {active && (
              <p className="text-sm text-muted">
                {active.resumedAt ? t("Идёт фокус") : t("Пауза")}
              </p>
            )}
          </>
        ) : (
          <>
            <DialValue>{formatDuration(minutes)}</DialValue>
            <p className="text-sm text-muted tabular-nums">
              {t(
                "до {0}",
                formatTime(new Date(now + minutes * 60_000).toISOString(), state.timeZone),
              )}
            </p>
          </>
        )}
      </Dial>

      {active ? (
        <div className="relative flex w-full max-w-sm flex-col items-center gap-5">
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
              {active.resumedAt ? t("Пауза") : t("Продолжить")}
            </button>
            <button
              type="button"
              onClick={() => act("POST", "/api/focus", { action: "finish" }, withoutFocus)}
              className="btn flex-1 rounded-full py-3"
            >
              {t("Завершить")}
            </button>
          </div>
          <Thought
            onSave={(text) =>
              act("POST", "/api/focus", { action: "distraction", text }, withDistraction(text))
            }
          />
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
          <button
            type="button"
            disabled={state.session !== null}
            onClick={start}
            className="btn btn-primary rounded-full px-14 py-3.5 text-lg shadow-lg shadow-primary/25"
          >
            {state.session ? t("Сначала заверши игру") : t("Начать")}
          </button>
          {pomodoros > 0 && <BreakTimer key={pomodoros} minutes={breakMinutes(pomodoros)} />}
          <Presets
            selected={preset?.id ?? null}
            onPick={(picked) => {
              const same = preset?.id === picked.id;
              setPreset(same ? null : picked);
              if (same) return;
              setMode("pomodoro");
              setMinutes(picked.minutes);
            }}
          />
        </div>
      )}
    </SplitScreen>
  );
}

/** Над чем работать. Можно и без дела, тогда время считается как лёгкое. */
function TaskPicker({
  tasks,
  value,
  free,
  today,
  onChange,
}: {
  tasks: TodayTask[];
  value: string | null;
  /** Название без дела: от своего таймера. */
  free: string | null;
  today: string;
  onChange: (id: string | null) => void;
}) {
  const selected = tasks.find(({ id }) => id === value);
  return (
    <Menu
      wide
      label={t("Над чем работать: {0}", selected?.title ?? free ?? t("без задачи"))}
      trigger={
        <>
          <span className="max-w-64 truncate text-base text-foreground">
            {selected?.title ?? free ?? t("Над чем работать")}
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
                <span className="block truncate">{item?.title ?? t("Без задачи")}</span>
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

/** Отвлекающая мысль. Поле появляется по кнопке, чтобы не маячить во время работы. */
function Thought({ onSave }: { onSave: (text: string) => void }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-white/5 hover:text-foreground"
      >
        <Icon path={ICONS.edit} className="size-4" />
        {t("Записать мысль")}
      </button>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const text = String(new FormData(event.currentTarget).get("text")).trim();
        if (text) onSave(text);
        setOpen(false);
      }}
      className="w-full"
    >
      <input
        name="text"
        aria-label={t("Отвлекающая мысль")}
        maxLength={200}
        autoComplete="off"
        autoFocus
        enterKeyHint="done"
        onBlur={(event) => !event.target.value.trim() && setOpen(false)}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
        className="field rounded-full text-center"
      />
    </form>
  );
}
