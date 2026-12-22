"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { formatDay, formatDuration } from "@/components/today/format";
import { useAction } from "@/components/today/today-provider";
import { minutesBetween, type Night, type SleepTimes } from "@/lib/rules/schedule";

/** Ночь, которую забыли отметить: время ставит человек, в засчитанные она не попадает. */
export function NightDialog({
  day,
  night,
  usual,
  latency,
  onClose,
}: {
  day: string;
  night?: Night;
  /** График этой ночи: с него начинаются поля. */
  usual: SleepTimes;
  /** За сколько минут засыпает: в сон это время не идёт. */
  latency: number;
  onClose: () => void;
}) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [times, setTimes] = useState({
    bed: night?.bed ?? usual.bed,
    wake: night?.wake ?? usual.wake,
  });
  const path = `/api/sleep/nights/${day}`;

  async function send(method: "PUT" | "DELETE") {
    if (!(await run(method, path, method === "PUT" ? times : undefined))) return;
    router.refresh();
    onClose();
  }

  return (
    <Modal title={t("Записать ночь")} onClose={onClose}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void send("PUT");
        }}
        className="mt-1 flex flex-col gap-4"
      >
        <p className="text-sm text-muted first-letter:uppercase">{formatDay(day)}</p>
        <div className="grid grid-cols-2 gap-3">
          {(["bed", "wake"] as const).map((kind) => (
            <label key={kind} className="flex flex-col gap-2 text-sm text-muted">
              {kind === "bed" ? t("Отбой") : t("Подъём")}
              <input
                type="time"
                value={times[kind]}
                onChange={(event) => setTimes({ ...times, [kind]: event.target.value })}
                required
                className="field text-center text-lg text-foreground tabular-nums"
              />
            </label>
          ))}
        </div>
        {times.bed && times.wake && (
          <p className="text-center text-2xl font-extrabold tabular-nums">
            {formatDuration(Math.max(0, minutesBetween(times.bed, times.wake) - latency))}
          </p>
        )}
        <p className="text-sm text-muted">
          {t("Войдёт в историю и среднее, но ночь не засчитается")}
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          {night?.manual && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void send("DELETE")}
              className="btn py-3 text-danger"
            >
              {t("Удалить")}
            </button>
          )}
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            {pending ? t("Сохраняем…") : t("Сохранить")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
