"use client";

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
    <Modal title={`Открыть на ${formatDuration(grantsMinutes)}`} onClose={onClose}>
      <form onSubmit={unlock} className="mt-3 flex flex-col gap-4">
        <ul className="flex flex-col gap-1 text-sm text-muted">
          <li>Осталось в этом месяце: {left}</li>
          {costBankMinutes > 0 && (
            <li>Спишется из банка выходных: {formatDuration(costBankMinutes)}</li>
          )}
          {costStreak > 0 && <li>Стрик дел сбросится: {costStreak}</li>}
        </ul>
        <input
          name="reason"
          aria-label="Причина"
          placeholder="Зачем?"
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
            Отмена
          </button>
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            Открыть
          </button>
        </div>
      </form>
    </Modal>
  );
}
