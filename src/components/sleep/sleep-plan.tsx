"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction } from "@/components/today/today-provider";
import { MARK_MARGIN, scheduleGap, type SleepSchedule } from "@/lib/rules/schedule";
import { nightsLeft, type SleepPlan } from "@/lib/rules/sleep-plan";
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
 * График сна и путь к цели. Пока тест не пройден, здесь же приглашение, одной строкой. Пройти его
 * заново и автоотметка — в окне графика.
 */
export function SleepSettings({
  schedule,
  plan,
  tuned,
  auto,
}: {
  schedule: SleepSchedule;
  plan: SleepPlan;
  tuned: boolean;
  auto: ReactNode;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"quiz" | "edit" | null>(null);
  const close = () => setDialog(null);
  const { target } = plan;
  const left = target ? nightsLeft(schedule, target) : 0;

  return (
    <section aria-label={t("График сна")} className="group-card p-4 md:p-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="section-title">
          {t("График")}
          <span className="ml-2.5 text-sm font-normal text-muted tabular-nums">
            {t("{0} сна", formatDuration(schedule.goalMinutes))}
          </span>
        </h2>
        <button
          type="button"
          aria-label={t("Изменить график")}
          title={t("Изменить график")}
          onClick={() => setDialog("edit")}
          className="icon-btn -mr-2"
        >
          <Icon path={ICONS.edit} className="size-4" />
        </button>
      </div>
      <dl className="mt-1">
        {ROWS.map(({ key, label }) => (
          <div key={key} className="row-line flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-muted">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">
              {schedule[key].bed} – {schedule[key].wake}
            </dd>
          </div>
        ))}
      </dl>
      {target && (
        <p className="mt-3 text-sm text-muted">
          <span className="font-bold text-foreground tabular-nums">
            {t("Идём к {0} – {1}", target.weekday.bed, target.weekday.wake)}
          </span>
          {" · "}
          {t("осталось ночей: {0}", left)}
        </p>
      )}
      {!plan.answers && !tuned && (
        <button
          type="button"
          onClick={() => setDialog("quiz")}
          className="mt-1 min-h-9 text-sm font-bold text-primary pointer-coarse:min-h-11"
        >
          {t("Подобрать под себя")}
        </button>
      )}

      {dialog === "quiz" && (
        <SleepQuiz
          schedule={schedule}
          saved={plan.answers}
          onClose={close}
          onSaved={() => router.refresh()}
        />
      )}
      {dialog === "edit" && (
        <EditSchedule
          schedule={schedule}
          stops={target !== null}
          auto={auto}
          onQuiz={() => setDialog("quiz")}
          onClose={close}
          onSaved={() => {
            close();
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

function EditSchedule({
  schedule,
  stops,
  auto,
  onQuiz,
  onClose,
  onSaved,
}: {
  schedule: SleepSchedule;
  /** Идём к цели шагами: график, поставленный руками, их отменит. */
  stops: boolean;
  auto: ReactNode;
  onQuiz: () => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { run, pending, error } = useAction();
  const [goalMinutes, setGoal] = useState(schedule.goalMinutes);
  const gap = scheduleGap({ ...schedule, goalMinutes });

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
          <span className="text-sm font-bold">{t("Сна нужно")}</span>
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
          {gap > 0 && !stops && ` ${t("По графику до цели не хватает {0}.", formatDuration(gap))}`}
          {stops && ` ${t("Если сохранить своё время, шаги к цели остановятся.")}`}
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary py-3">
          {pending ? t("Сохраняем…") : t("Сохранить")}
        </button>
      </form>
      <div className="mt-4 border-t border-foreground/6 pt-2">
        <button
          type="button"
          onClick={onQuiz}
          className="min-h-9 text-sm font-bold text-muted transition-colors hover:text-foreground pointer-coarse:min-h-11"
        >
          {t("Подобрать тестом")}
        </button>
        {auto}
      </div>
    </Modal>
  );
}
