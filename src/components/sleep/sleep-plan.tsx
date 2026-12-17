"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction } from "@/components/today/today-provider";
import {
  MARK_MARGIN,
  minutesBetween,
  scheduleGap,
  shiftBed,
  shiftTime,
  type SleepSchedule,
} from "@/lib/rules/schedule";
import { SleepQuiz } from "./sleep-quiz";

const ROWS = [
  { key: "weekday", label: "Будни" },
  { key: "weekend", label: "Выходные" },
] as const;
/** Кофеин держится долго: последняя чашка за восемь часов до сна. */
const COFFEE_BEFORE = 8 * 60;
const SCREENS_BEFORE = 60;

/**
 * График сна. Подобрать его просим один раз, в самом начале. Дальше остаётся маленькая
 * кнопка внизу: если режим уже подошёл, менять его нужно редко.
 */
export function SleepPlan({
  schedule,
  isWeekend,
  tuned,
}: {
  schedule: SleepSchedule;
  isWeekend: boolean;
  /** Человек уже подобрал или сам поставил график. */
  tuned: boolean;
}) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [dialog, setDialog] = useState<"quiz" | "edit" | null>(null);
  const gap = scheduleGap(schedule);
  const tonight = (isWeekend ? schedule.weekend : schedule.weekday).bed;

  const saved = () => {
    setDialog(null);
    router.refresh();
  };

  return (
    <section aria-label="График сна" className="relative flex w-full max-w-sm flex-col gap-6">
      {!tuned && (
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="font-bold">Подберём график под тебя</p>
          <p className="text-sm text-muted">Пять вопросов, меньше минуты</p>
          <button
            type="button"
            onClick={() => setDialog("quiz")}
            className="btn btn-primary mt-3 rounded-full px-8"
          >
            Подобрать
          </button>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-4 text-center">
        {ROWS.map(({ key, label }) => {
          const { bed, wake } = schedule[key];
          return (
            <div key={key}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-0.5 text-lg leading-tight font-bold tabular-nums">
                {bed} – {wake}
                <span className="block text-sm font-normal text-muted">
                  {formatDuration(minutesBetween(bed, wake))}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>

      <ol className="relative flex flex-col gap-3 self-center text-sm before:absolute before:inset-y-2 before:left-[3px] before:w-px before:bg-white/12">
        {[
          [shiftTime(tonight, -COFFEE_BEFORE), "последний кофе"],
          [shiftTime(tonight, -SCREENS_BEFORE), "приглушить свет и экраны"],
          [tonight, "отбой"],
        ].map(([time, text], index) => (
          <li key={text} className="relative flex items-center gap-3 text-muted">
            <span
              aria-hidden
              className={`size-1.75 shrink-0 rounded-full ${index === 2 ? "bg-primary" : "bg-muted"}`}
            />
            <span className="font-mono font-bold text-foreground tabular-nums">{time}</span>
            {text}
          </li>
        ))}
      </ol>

      {gap > 0 && (
        <p className="text-center text-sm text-muted">
          До цели не хватает {formatDuration(gap)}.{" "}
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (await run("PUT", "/api/sleep/schedule", shiftBed(schedule))) router.refresh();
            }}
            className="font-bold text-primary"
          >
            Лечь раньше на {formatDuration(Math.min(15, gap))}
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => setDialog("edit")}
        className="self-center rounded-lg px-3 py-1.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
      >
        Изменить режим
      </button>

      {dialog === "quiz" && (
        <SleepQuiz wake={schedule.weekday.wake} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog === "edit" && (
        <EditSchedule
          schedule={schedule}
          onClose={() => setDialog(null)}
          onSaved={saved}
          onQuiz={() => setDialog("quiz")}
        />
      )}
    </section>
  );
}

function EditSchedule({
  schedule,
  onClose,
  onSaved,
  onQuiz,
}: {
  schedule: SleepSchedule;
  onClose: () => void;
  onSaved: () => void;
  onQuiz: () => void;
}) {
  const { run, pending, error } = useAction();
  const [goalMinutes, setGoal] = useState(schedule.goalMinutes);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const times = (key: string) => ({ bed: data.get(`${key}-bed`), wake: data.get(`${key}-wake`) });
    const body = { weekday: times("weekday"), weekend: times("weekend"), goalMinutes };
    if (await run("PUT", "/api/sleep/schedule", body)) onSaved();
  }

  return (
    <Modal title="График сна" onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-2">
          <span />
          <span className="text-center text-sm text-muted">Отбой</span>
          <span className="text-center text-sm text-muted">Подъём</span>
          {ROWS.map(({ key, label }) => (
            <div key={key} className="contents">
              <span className="text-sm font-bold">{label}</span>
              {(["bed", "wake"] as const).map((kind) => (
                <input
                  key={kind}
                  type="time"
                  name={`${key}-${kind}`}
                  aria-label={`${label}: ${kind === "bed" ? "отбой" : "подъём"}`}
                  defaultValue={schedule[key][kind]}
                  required
                  className="field px-2 text-center font-mono"
                />
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Цель</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Меньше"
              disabled={goalMinutes <= 360}
              onClick={() => setGoal(goalMinutes - 15)}
              className="btn size-10 p-0"
            >
              −
            </button>
            <output className="w-20 text-center font-bold tabular-nums">
              {formatDuration(goalMinutes)}
            </output>
            <button
              type="button"
              aria-label="Больше"
              disabled={goalMinutes >= 660}
              onClick={() => setGoal(goalMinutes + 15)}
              className="btn size-10 p-0"
            >
              +
            </button>
          </div>
        </div>
        <p className="text-sm text-muted">
          Отметить сон можно в пределах {formatDuration(MARK_MARGIN)} до и после этого времени.
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary py-3">
          {pending ? "Сохраняем…" : "Сохранить"}
        </button>
        <button
          type="button"
          onClick={onQuiz}
          className="text-sm font-bold text-muted hover:text-foreground"
        >
          Подобрать по вопросам
        </button>
      </form>
    </Modal>
  );
}
