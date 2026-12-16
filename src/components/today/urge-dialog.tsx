"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Modal } from "@/components/modal";
import type { UrgeAction } from "@/lib/rules/play";
import { Relax } from "./relax";
import { useToday } from "./today-provider";
import { UrgeScale } from "./urge-scale";

/** «Тянет играть»: заметить тягу, сделать что-то одно и посмотреть, что изменилось. */
export function UrgeDialog({ onClose }: { onClose: () => void }) {
  const { state, act, showToast } = useToday();
  const [intensity, setIntensity] = useState(7);
  const [after, setAfter] = useState(5);
  const [action, setAction] = useState<UrgeAction | null>(null);
  const [finished, setFinished] = useState(false);
  const finish = useCallback(() => setFinished(true), []);

  function save(resisted: boolean) {
    act("POST", "/api/urges", { intensity, after, action, resisted });
    showToast(
      resisted
        ? { id: "urge", title: "Получилось", body: "Записал. Это видно в итогах недели" }
        : { id: "urge", title: "Хорошо, что заметно", body: "Попробуй другой способ или 10 минут дела" },
    );
    onClose();
  }

  return (
    <Modal title={finished ? "А теперь?" : "Тянет играть"} onClose={onClose}>
      {!action && (
        <div className="mt-4 flex flex-col gap-5">
          <p className="text-sm text-muted">
            Тяга обычно накатывает и спадает. Не спорь с ней, а выбери что-то одно.
          </p>
          <UrgeScale label="Насколько сильно" value={intensity} onChange={setIntensity} />
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setAction("relax")} className="btn py-3">
              Расслабиться, 1 минута
            </button>
            <button type="button" onClick={() => setAction("move")} className="btn py-3">
              Подвигаться, 5 минут
            </button>
            {state.urgePlan ? (
              <button type="button" onClick={() => setAction("plan")} className="btn py-3">
                Мой план: {state.urgePlan}
              </button>
            ) : (
              <Link
                href="/settings"
                onClick={onClose}
                className="p-2 text-center text-sm font-bold text-primary"
              >
                Придумать свой план заранее
              </Link>
            )}
          </div>
        </div>
      )}

      {action && !finished && (
        <div className="mt-4 flex flex-col gap-4">
          {action === "relax" ? (
            <Relax seconds={60} onDone={finish} />
          ) : (
            <p className="py-4 text-center text-lg">
              {action === "move"
                ? "Встань из-за стола: 20 приседаний или 5 минут быстрой ходьбы."
                : state.urgePlan}
            </p>
          )}
          <button type="button" onClick={finish} className="btn py-3">
            {action === "relax" ? "Хватит" : "Сделано"}
          </button>
        </div>
      )}

      {finished && (
        <div className="mt-4 flex flex-col gap-5">
          <UrgeScale label="Насколько тянет сейчас" value={after} onChange={setAfter} />
          <div className="flex gap-2">
            <button type="button" onClick={() => save(false)} className="btn flex-1 px-2 py-3">
              Всё ещё тянет
            </button>
            <button type="button" onClick={() => save(true)} className="btn btn-success flex-1 px-2 py-3">
              Отпустило
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
