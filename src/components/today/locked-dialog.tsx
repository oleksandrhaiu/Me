"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { formatDuration } from "./format";
import { useAction, useToday } from "./today-provider";

/** Экран «Шлюз закрыт» с экстренным разблокировщиком и его ценой. */
export function LockedDialog({ hint, onClose }: { hint: string; onClose: () => void }) {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const [unlocking, setUnlocking] = useState(false);
  const { left, grantsMinutes, costStreak, costBankMinutes } = state.emergency;

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    if (await run("POST", "/api/emergency-unlock", { reason })) onClose();
  }

  return (
    <Modal title={unlocking ? "Открыть раньше" : "Игры ещё не открыты"} onClose={onClose}>
      {unlocking ? (
        <form onSubmit={unlock} className="mt-2 flex flex-col gap-4">
          <p className="text-muted">
            Получишь {formatDuration(grantsMinutes)}. Осталось разблокировок в этом месяце: {left}.
          </p>
          <div>
            <p className="font-bold">Цена</p>
            <ul className="mt-1 list-inside list-disc text-danger">
              {costStreak > 0 && <li>Стрик задач сгорит: {costStreak}</li>}
              <li>Банк выходного дня: −{formatDuration(costBankMinutes)}</li>
            </ul>
          </div>
          <textarea
            name="reason"
            aria-label="Зачем"
            placeholder="Зачем?"
            rows={2}
            maxLength={500}
            required
            className="field"
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="btn bg-danger py-3 text-background hover:bg-danger"
          >
            Заплатить и открыть
          </button>
        </form>
      ) : (
        <>
          <p className="mt-2 text-muted">{hint}</p>
          <button
            type="button"
            disabled={left === 0}
            onClick={() => setUnlocking(true)}
            className="btn mt-6 w-full bg-transparent py-3 text-danger disabled:text-muted"
          >
            {left === 0 ? "Разблокировки в этом месяце закончились" : "Открыть экстренно"}
          </button>
        </>
      )}
      <button
        type="button"
        onClick={onClose}
        className="btn mt-3 w-full py-3"
      >
        {unlocking ? "Не надо" : "Понятно"}
      </button>
    </Modal>
  );
}
