"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { useToday } from "./today-provider";

/** Экран «Шлюз закрыт» с экстренным разблокировщиком и его ценой. */
export function LockedDialog({ hint, onClose }: { hint: string; onClose: () => void }) {
  const { state, error, pending, send } = useToday();
  const [unlocking, setUnlocking] = useState(false);
  const { left, grantsMinutes, costStreak, costBankMinutes } = state.emergency;

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    if (await send("POST", "/api/emergency-unlock", { reason })) onClose();
  }

  return (
    <Modal title={unlocking ? "Экстренная разблокировка" : "Шлюз закрыт"} onClose={onClose}>
      {unlocking ? (
        <form onSubmit={unlock} className="mt-2 flex flex-col gap-4">
          <p className="text-muted">
            Получишь {grantsMinutes} мин. Осталось разблокировок в этом месяце: {left}.
          </p>
          <div>
            <p className="font-bold">Цена</p>
            <ul className="mt-1 list-inside list-disc text-danger">
              <li>Стрик задач сгорит: {costStreak}</li>
              <li>Банк выходного дня: −{costBankMinutes} мин</li>
            </ul>
          </div>
          <textarea
            name="reason"
            aria-label="Зачем"
            placeholder="Зачем?"
            rows={2}
            maxLength={500}
            required
            className="w-full rounded-control border border-white/10 bg-background/60 px-4 py-3 outline-none focus-visible:border-primary"
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded-control bg-danger px-4 py-3 font-bold text-background disabled:opacity-60"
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
            className="mt-6 w-full rounded-control px-4 py-3 font-bold text-danger disabled:text-muted"
          >
            {left === 0 ? "Разблокировки в этом месяце закончились" : "Открыть экстренно"}
          </button>
        </>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-3 w-full rounded-control bg-white/10 px-4 py-3 font-bold"
      >
        {unlocking ? "Не надо" : "Понятно"}
      </button>
    </Modal>
  );
}
