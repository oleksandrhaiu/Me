"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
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

/** График сна, путь к цели и тест. Пока тест не пройден, здесь же приглашение, одной строкой. */
export function SleepSettings({
  schedule,
  plan,
  tuned,
}: {
  schedule: SleepSchedule;
  plan: SleepPlan;
  tuned: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"quiz" | "edit" | null>(null);
  const close = () => setDialog(null);
  const { target } = plan;
  const left = target ? nightsLeft(schedule, target) : 0;

  return (
    <section aria-label={t("График сна")}>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="section-title">{t("Твой график")}</h2>
        <button
          type="button"
          aria-label={t("Изменить график")}
          title={t("Изменить график")}
          onClick={() => setDialog("edit")}
          className="icon-btn"
        >
          <Icon path={ICONS.edit} className="size-4" />
        </button>
      </div>
      <dl className="mt-2">
        {ROWS.map(({ key, label }) => (
          <div key={key} className="row-line flex items-baseline justify-between gap-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">
              {schedule[key].bed} – {schedule[key].wake}
            </dd>
          </div>
        ))}
        <div className="row-line flex items-baseline justify-between gap-4 py-3">
          <dt className="text-muted">{t("Сна нужно")}</dt>
          <dd className="text-lg font-bold tabular-nums">{formatDuration(schedule.goalMinutes)}</dd>
        </div>
      </dl>
      {target && (
        <p className="mt-3 text-sm text-muted">
          <span className="font-bold text-foreground tabular-nums">
            {t("Идём к {0} – {1}", target.weekday.bed, target.weekday.wake)}
          </span>
          {". "}
          {t("Каждая ночь вовремя сдвигает график на 15 минут, осталось таких ночей: {0}", left)}
        </p>
      )}
      <button
        type="button"
        onClick={() => setDialog("quiz")}
        className={`mt-3 py-1.5 text-sm font-bold transition-colors pointer-coarse:min-h-11 ${
          plan.answers || tuned ? "text-muted hover:text-foreground" : "text-primary"
        }`}
      >
        {plan.answers
          ? t("Пройти тест заново")
          : tuned
            ? t("Уточнить тестом")
            : t("Подобрать под себя: тест на 2 минуты")}
      </button>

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
  onClose,
  onSaved,
}: {
  schedule: SleepSchedule;
  /** Идём к цели шагами: график, поставленный руками, их отменит. */
  stops: boolean;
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
    </Modal>
  );
}
