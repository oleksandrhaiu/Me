"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { MARK_MARGIN, scheduleGap, shiftBed, type SleepSchedule } from "@/lib/rules/schedule";
import { SleepQuiz } from "./sleep-quiz";

const ROWS = [
  {
    key: "weekday",
    get label() {
      return t("Будни");
    },
  },
  {
    key: "weekend",
    get label() {
      return t("Выходные");
    },
  },
] as const;
/**
 * График прямо под временем: нажал и поменял. Пока его не подбирали, здесь приглашение
 * ответить на вопросы.
 */
export function SleepSettings({
  schedule,
  tonight,
  tuned,
}: {
  schedule: SleepSchedule;
  /** График ближайшей ночи. */
  tonight: { bed: string; wake: string };
  tuned: boolean;
}) {
  const router = useRouter();
  const { sleepMarks } = useToday().state;
  // Пора отметить сон — главная кнопка та, а приглашение тихое.
  const quiet = sleepMarks.bed.state === "open" || sleepMarks.wake.state === "open";
  const [dialog, setDialog] = useState<"quiz" | "edit" | null>(null);
  const close = () => setDialog(null);
  const saved = () => {
    close();
    router.refresh();
  };

  return (
    <>
      {tuned ? (
        <button
          type="button"
          title={t("График сна")}
          onClick={() => setDialog("edit")}
          className="flex min-h-11 items-center gap-2 rounded-full bg-white/8 px-5 font-semibold tabular-nums transition hover:bg-white/12 active:scale-97"
        >
          <span className="sr-only">{t("График сна:")} </span>
          {tonight.bed} – {tonight.wake}
          <Icon path={ICONS.edit} className="size-4 text-muted" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setDialog("quiz")}
          className={`btn min-h-11 px-6 ${quiet ? "" : "btn-primary snow-cap"}`}
        >
          {t("Подобрать график под себя")}
        </button>
      )}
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

/** Если до цели не хватает сна, предлагает лечь чуть раньше. */
export function SleepGap({ schedule }: { schedule: SleepSchedule }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const gap = scheduleGap(schedule);
  if (gap <= 0) return null;

  return (
    <p className="text-center text-sm text-muted">
      {t("По графику до цели не хватает {0}.", formatDuration(gap))}{" "}
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (await run("PUT", "/api/sleep/schedule", shiftBed(schedule))) router.refresh();
        }}
        className="py-2 font-bold text-primary"
      >
        {t("Лечь раньше на {0}", formatDuration(Math.min(15, gap)))}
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
    <Modal title={t("График сна")} onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-2">
          <span />
          <span className="text-center text-sm text-muted">{t("Отбой")}</span>
          <span className="text-center text-sm text-muted">{t("Подъём")}</span>
          {ROWS.map(({ key, label }) => (
            <div key={key} className="contents">
              <span className="text-sm font-bold">{label}</span>
              {(["bed", "wake"] as const).map((kind) => (
                <input
                  key={kind}
                  type="time"
                  name={`${key}-${kind}`}
                  aria-label={`${label}: ${kind === "bed" ? t("отбой") : t("подъём")}`}
                  defaultValue={schedule[key][kind]}
                  required
                  className="field px-2 text-center tabular-nums"
                />
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">{t("Цель")}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={t("Меньше")}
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
              aria-label={t("Больше")}
              disabled={goalMinutes >= 660}
              onClick={() => setGoal(goalMinutes + 15)}
              className="btn size-10 p-0"
            >
              +
            </button>
          </div>
        </div>
        <p className="text-sm text-muted">
          {t(
            "Отметить сон можно в пределах {0} до и после этого времени.",
            formatDuration(MARK_MARGIN),
          )}
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary py-3">
          {pending ? t("Сохраняем…") : t("Сохранить")}
        </button>
        <button
          type="button"
          onClick={onQuiz}
          className="text-sm font-bold text-muted hover:text-foreground"
        >
          {t("Подобрать по вопросам")}
        </button>
      </form>
    </Modal>
  );
}
