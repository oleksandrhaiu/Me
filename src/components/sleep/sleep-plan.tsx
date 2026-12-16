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

/** График сна: видно сразу, правится в одном окне или подбирается по вопросам. */
export function SleepPlan({ schedule, isWeekend }: { schedule: SleepSchedule; isWeekend: boolean }) {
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
    <section aria-label="График сна" className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold">График</h2>
        <button type="button" onClick={() => setDialog("edit")} className="btn px-3 py-1.5 text-sm">
          Изменить
        </button>
      </div>
      <dl className="flex flex-col gap-2">
        {ROWS.map(({ key, label }) => {
          const { bed, wake } = schedule[key];
          return (
            <div key={key} className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">{label}</dt>
              <dd className="font-mono font-bold tabular-nums">
                {bed} → {wake}
                <span className="ml-3 font-normal text-muted">
                  {formatDuration(minutesBetween(bed, wake))}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>

      {gap > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-control bg-glow/10 px-4 py-3 text-sm">
          <p>До цели не хватает {formatDuration(gap)}</p>
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (await run("PUT", "/api/sleep/schedule", shiftBed(schedule))) router.refresh();
            }}
            className="btn shrink-0 px-3 py-2"
          >
            Лечь раньше на {formatDuration(Math.min(15, gap))}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="button" onClick={() => setDialog("quiz")} className="btn btn-primary py-3">
        Подобрать график под меня
      </button>

      <ul className="flex flex-col gap-1.5 border-t border-white/5 pt-4 text-sm text-muted">
        {[
          [shiftTime(tonight, -COFFEE_BEFORE), "последний кофе"],
          [shiftTime(tonight, -SCREENS_BEFORE), "приглушить свет и экраны"],
          [tonight, "отбой"],
        ].map(([time, text]) => (
          <li key={text} className="flex gap-3">
            <span className="font-mono font-bold text-foreground tabular-nums">{time}</span>
            {text}
          </li>
        ))}
      </ul>

      {dialog === "quiz" && (
        <SleepQuiz wake={schedule.weekday.wake} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog === "edit" && (
        <EditSchedule schedule={schedule} onClose={() => setDialog(null)} onSaved={saved} />
      )}
    </section>
  );
}

function EditSchedule({
  schedule,
  onClose,
  onSaved,
}: {
  schedule: SleepSchedule;
  onClose: () => void;
  onSaved: () => void;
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
            <output className="w-20 text-center font-mono font-bold tabular-nums">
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
      </form>
    </Modal>
  );
}
