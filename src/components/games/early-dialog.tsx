"use client";

import { t } from "@/lib/i18n";
import type { FormEvent } from "react";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";

/** Открыть игры раньше: сразу видно, что получишь и чем заплатишь. */
export function EarlyDialog({ onClose }: { onClose: () => void }) {
  const { run, pending, error } = useAction();
  const { left, grantsMinutes, costStreak, costBankMinutes } = useToday().state.emergency;

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    if (await run("POST", "/api/emergency-unlock", { reason })) onClose();
  }

  return (
    <Modal title={t("Открыть на {0}", formatDuration(grantsMinutes))} onClose={onClose}>
      <form onSubmit={unlock} className="mt-3 flex flex-col gap-4">
        <ul className="flex flex-col gap-1 text-sm text-muted">
          <li>{t("Осталось в этом месяце: {0}", left)}</li>
          {costBankMinutes > 0 && (
            <li>{t("Спишется из банка выходных: {0}", formatDuration(costBankMinutes))}</li>
          )}
          {costStreak > 0 && <li>{t("Стрик задач сбросится: {0}", costStreak)}</li>}
        </ul>
        <input
          name="reason"
          aria-label={t("Причина")}
          placeholder={t("Зачем?")}
          maxLength={500}
          required
          className="field"
        />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn flex-1 py-3">
            {t("Отмена")}
          </button>
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            {t("Открыть")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
