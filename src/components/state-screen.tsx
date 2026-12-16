"use client";

import { useState } from "react";
import { Modal } from "@/components/modal";
import { Screen } from "@/components/shell/screen";
import { useAction, useToday } from "@/components/today/today-provider";
import type { GraceTarget } from "@/lib/rules/gate";

const GRACE: Record<GraceTarget, { label: string; text: string; used: string }> = {
  sleep: {
    label: "Плохая ночь",
    text: "Прошлая ночь не считается",
    used: "прошлая ночь не считается",
  },
  slots: {
    label: "Нет сил на дела",
    text: "Играть можно без цели в очках, стрик дел сохранится",
    used: "играть можно без цели в очках",
  },
  habit: {
    label: "Не до привычек",
    text: "Стрики привычек сохранятся",
    used: "стрики привычек сохранятся",
  },
};

/** Как ты сегодня: болезнь и поблажки. Отдельно от сна и дел, потому что касается всего дня. */
export function StateScreen() {
  const { mode, grace } = useToday().state;
  const { run, pending, error } = useAction();
  const [choosing, setChoosing] = useState<GraceTarget | null>(null);
  const sick = mode === "sick";

  async function spend(target: GraceTarget) {
    if (await run("POST", "/api/mode", { mode: "grace", target })) setChoosing(null);
  }

  return (
    <Screen title="Состояние">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="Самочувствие" className="card flex flex-col gap-4 p-6">
          <div>
            <h2 className="text-lg font-bold">{sick ? "Отдыхай" : "Болеешь?"}</h2>
            <p className="text-sm text-muted">
              Ничего не обязательно, стрики на паузе, игр немного
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("POST", "/api/mode", { mode: "sick", on: !sick })}
            className={`btn self-start ${sick ? "btn-success" : ""}`}
          >
            {sick ? "Мне лучше" : "Я болею"}
          </button>
          {error && !choosing && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        {!sick && (
          <section aria-label="Поблажка" className="card flex flex-col gap-4 p-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-bold">Поблажка</h2>
              <p className="text-sm text-muted">Осталось в этом месяце: {grace.left}</p>
            </div>
            {grace.target ? (
              <p className="text-glow">Сегодня {GRACE[grace.target].used}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(Object.keys(GRACE) as GraceTarget[]).map((target) => (
                  <li key={target}>
                    <button
                      type="button"
                      disabled={pending || grace.left === 0}
                      onClick={() => setChoosing(target)}
                      className="btn w-full px-4 py-3 text-left"
                    >
                      {GRACE[target].label}
                      <span className="block text-sm font-normal text-muted">
                        {GRACE[target].text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {choosing && (
        <Modal title={GRACE[choosing].label} onClose={() => setChoosing(null)}>
          <p className="mt-2 text-muted">{GRACE[choosing].text}. Отменить не получится.</p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-6 flex gap-2">
            <button type="button" onClick={() => setChoosing(null)} className="btn flex-1 py-3">
              Не сейчас
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => spend(choosing)}
              className="btn btn-primary flex-1 py-3"
            >
              Взять
            </button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
