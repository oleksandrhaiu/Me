"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction } from "@/components/today/today-provider";
import { MARK_MARGIN, scheduleGap, shiftBed, type SleepSchedule } from "@/lib/rules/schedule";
import { SleepQuiz } from "./sleep-quiz";

const ROWS = [
  { key: "weekday", label: "Будни" },
  { key: "weekend", label: "Выходные" },
] as const;
/** Шестерёнка в углу: график и подбор. Когда режим подошёл, нужны они редко. */
export function SleepSettings({ schedule }: { schedule: SleepSchedule }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"quiz" | "edit" | null>(null);
  const close = () => setDialog(null);
  const saved = () => {
    close();
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        aria-label="График сна"
        title="График сна"
        onClick={() => setDialog("edit")}
        className="grid size-11 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
      >
        <Icon path={ICONS.gear} className="size-5" />
      </button>
      {dialog === "quiz" && (
        <SleepQuiz wake={schedule.weekday.wake} onClose={close} onSaved={saved} />
      )}
      {dialog === "edit" && (
        <EditSchedule
          schedule={schedule}
          onClose={close}
          onSaved={saved}
          onQuiz={() => setDialog("quiz")}
        />
      )}
    </>
  );
}

/** Первый подбор графика. Когда график есть, приглашение исчезает насовсем. */
export function SleepInvite({ wake }: { wake: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Подбор графика"
      className="relative z-10 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-card bg-primary/18 p-5 md:p-6"
    >
      <span aria-hidden className="text-4xl">
        🌙
      </span>
      <div className="min-w-52 flex-1">
        <h2 className="text-xl font-extrabold">Подберём график под тебя</h2>
        <p className="mt-1 text-muted">Пять вопросов, меньше минуты</p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-primary rounded-full px-8 py-3"
      >
        Подобрать
      </button>
      {open && (
        <SleepQuiz
          wake={wake}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

/** Если до цели не хватает сна, предлагает лечь чуть раньше. */
export function SleepGap({ schedule }: { schedule: SleepSchedule }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const gap = scheduleGap(schedule);
  if (gap <= 0) return null;

  return (
    <p className="text-center text-sm text-muted">
      По графику до цели не хватает {formatDuration(gap)}.{" "}
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (await run("PUT", "/api/sleep/schedule", shiftBed(schedule))) router.refresh();
        }}
        className="py-2 font-bold text-primary"
      >
        Лечь раньше на {formatDuration(Math.min(15, gap))}
      </button>
      {error && (
        <span role="alert" className="block text-danger">
          {error}
        </span>
      )}
    </p>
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
