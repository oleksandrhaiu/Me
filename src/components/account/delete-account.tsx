"use client";

import { useActionState, useState } from "react";
import { deleteAccount } from "@/app/(app)/settings/actions";
import { Modal } from "@/components/modal";

export function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState(deleteAccount, null);

  return (
    <>
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="self-center rounded-lg px-3 py-2 text-sm font-semibold text-muted transition-colors hover:text-danger"
      >
        Удалить аккаунт
      </button>
      {asking && (
        <Modal title="Удалить аккаунт?" onClose={() => setAsking(false)}>
          <p className="mt-2 text-muted">
            Сразу исчезнут дела, привычки, вся история, записи и переписки, в том числе у
            собеседников. Вернуть ничего нельзя. Данные можно сначала скачать в аккаунте.
          </p>
          <form action={action} className="mt-5 flex flex-col gap-4">
            {hasPassword && (
              <input
                type="password"
                name="password"
                aria-label="Пароль"
                placeholder="Пароль"
                autoComplete="current-password"
                required
                className="field"
              />
            )}
            {state?.error && (
              <p role="alert" className="text-sm text-danger">
                {state.error}
              </p>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
                Отмена
              </button>
              <button type="submit" disabled={pending} className="btn flex-1 py-3 text-danger">
                {pending ? "Удаляем…" : "Удалить"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
