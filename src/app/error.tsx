"use client";

import { t } from "@/lib/i18n";
/** Лежит в корне: error.tsx рядом с layout не ловит ошибки самого layout. */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-8 text-center"
    >
      <h1 className="text-xl font-bold">{t("Не получилось загрузить")}</h1>
      <p className="text-muted">{t("Проверь сеть и попробуй ещё раз.")}</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary px-6 py-3">
        {t("Повторить")}
      </button>
    </div>
  );
}
