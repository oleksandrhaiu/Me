"use client";

import { useState } from "react";
import { Modal } from "@/components/modal";
import type { GraceTarget } from "@/lib/rules/gate";
import { useToday } from "./today-provider";

const GRACE: Record<GraceTarget, { label: string; used: string }> = {
  sleep: { label: "Простить сон", used: "сон прощён" },
  slots: { label: "Простить одну задачу", used: "одна задача прощена" },
  habit: { label: "Сохранить стрики привычек", used: "стрики привычек сохранены" },
};

const BUTTON = "rounded-control bg-white/5 px-4 py-3 font-bold disabled:opacity-60";

export function ModeSection() {
  const { state, pending, send } = useToday();
  const [choosing, setChoosing] = useState(false);
  const { mode, grace } = state;

  async function spend(target: GraceTarget) {
    await send("POST", "/api/mode", { mode: "grace", target });
    setChoosing(false);
  }

  return (
    <section aria-label="Режим дня" className="card flex flex-col gap-4 p-6">
      <h2 className="text-lg font-bold">Режим дня</h2>
      {mode === "sick" && (
        <p className="text-muted">
          Больничный до конца дня. Сон и задачи не обязательны, стрики заморожены.
        </p>
      )}
      {mode === "weekend" && (
        <p className="text-muted">
          Выходной: окна сна шире, задачи необязательны.
          {state.weekendBankMinutes > 0 &&
            ` В лимит входит бонус за привычки: ${state.weekendBankMinutes} мин.`}
        </p>
      )}
      {grace.target && mode !== "sick" && (
        <p className="text-glow">Щадящий день: {GRACE[grace.target].used}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => send("POST", "/api/mode", { mode: "sick", on: mode !== "sick" })}
          className={BUTTON}
        >
          {mode === "sick" ? "Отменить больничный" : "Я болею"}
        </button>
        {mode !== "sick" && !grace.target && (
          <button
            type="button"
            disabled={pending || grace.left === 0}
            onClick={() => setChoosing(true)}
            className={BUTTON}
          >
            Щадящий день · {grace.left}
          </button>
        )}
      </div>

      {choosing && (
        <Modal title="Щадящий день" onClose={() => setChoosing(false)}>
          <p className="mt-2 text-muted">
            Осталось в этом месяце: {grace.left}. Отменить выбор будет нельзя.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {(Object.keys(GRACE) as GraceTarget[]).map((target) => (
              <button
                key={target}
                type="button"
                disabled={pending}
                onClick={() => spend(target)}
                className={BUTTON}
              >
                {GRACE[target].label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setChoosing(false)}
              className="px-4 py-3 font-bold text-muted"
            >
              Не сейчас
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
