"use client";

import { useState } from "react";
import { Modal } from "@/components/modal";
import type { GraceTarget } from "@/lib/rules/gate";
import { formatDuration } from "./format";
import { useAction, useToday } from "./today-provider";

const GRACE: Record<GraceTarget, { label: string; used: string }> = {
  sleep: { label: "Простить сон", used: "сон прощён" },
  slots: { label: "Играть без 30м фокуса", used: "минимум фокуса не нужен" },
  habit: { label: "Сохранить стрики привычек", used: "стрики привычек сохранены" },
};

export function ModePanel() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const [choosing, setChoosing] = useState(false);
  const { mode, grace } = state;

  async function spend(target: GraceTarget) {
    if (await run("POST", "/api/mode", { mode: "grace", target })) setChoosing(false);
  }

  return (
    <section aria-label="Режим дня" className="flex flex-col gap-3 text-sm">
      {mode === "sick" && (
        <p className="text-muted">
          Больничный до конца дня. Сон и задачи не обязательны, стрики заморожены.
        </p>
      )}
      {mode === "weekend" && (
        <p className="text-muted">
          Выходной: окна сна шире, дневной счёт можно не набирать.
          {state.weekendBankMinutes > 0 &&
            ` В лимит входит банк: ${formatDuration(state.weekendBankMinutes)}.`}
        </p>
      )}
      {grace.target && mode !== "sick" && (
        <p className="text-glow">Щадящий день: {GRACE[grace.target].used}</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run("POST", "/api/mode", { mode: "sick", on: mode !== "sick" })}
          className="btn flex-1 px-3"
        >
          {mode === "sick" ? "Отменить больничный" : "Я болею"}
        </button>
        {mode !== "sick" && !grace.target && (
          <button
            type="button"
            disabled={pending || grace.left === 0}
            onClick={() => setChoosing(true)}
            className="btn flex-1 px-3 whitespace-nowrap"
          >
            Щадящий день · {grace.left}
          </button>
        )}
      </div>
      {error && !choosing && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {choosing && (
        <Modal title="Щадящий день" onClose={() => setChoosing(false)}>
          <p className="mt-2 text-muted">
            Осталось в этом месяце: {grace.left}. Отменить выбор будет нельзя.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {(Object.keys(GRACE) as GraceTarget[]).map((target) => (
              <button
                key={target}
                type="button"
                disabled={pending}
                onClick={() => spend(target)}
                className="btn py-3"
              >
                {GRACE[target].label}
              </button>
            ))}
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => setChoosing(false)}
              className="btn bg-transparent py-3 text-muted"
            >
              Не сейчас
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
