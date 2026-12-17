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
    <section aria-label="График сна" className="flex min-w-0 flex-col gap-6">
      {!tuned && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-primary/12 p-4">
          <div>
            <p className="font-bold">Подберём график под тебя</p>
            <p className="text-sm text-muted">Пять вопросов, меньше минуты</p>
          </div>
          <button
            type="button"
            onClick={() => setDialog("quiz")}
            className="btn btn-primary rounded-full px-6"
          >
            Подобрать
          </button>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">График</h2>
          <button
            type="button"
            onClick={() => setDialog("edit")}
            className="-mr-2 rounded-lg px-2 py-1.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
          >
            Изменить
          </button>
        </div>
        <dl>
          {ROWS.map(({ key, label }) => {
            const { bed, wake } = schedule[key];
            return (
              <div key={key} className="row-line flex items-baseline gap-4 py-3">
                <dt className="flex-1">{label}</dt>
                <dd className="font-bold tabular-nums">
                  {bed} – {wake}
                </dd>
                <dd className="w-24 text-right text-sm text-muted tabular-nums">
                  {formatDuration(minutesBetween(bed, wake))}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="py-1.5 font-bold">Сегодня вечером</h2>
        <ol>
          {[
            [shiftTime(tonight, -COFFEE_BEFORE), "Последний кофе"],
            [shiftTime(tonight, -SCREENS_BEFORE), "Приглушить свет и экраны"],
            [tonight, "Отбой"],
          ].map(([time, text]) => (
            <li key={text} className="row-line flex items-baseline gap-4 py-3">
              <span className="flex-1">{text}</span>
              <span className="font-bold tabular-nums">{time}</span>
            </li>
          ))}
        </ol>
      </div>

      {gap > 0 && (
        <p className="text-sm text-muted">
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
