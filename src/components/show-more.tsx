"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

/**
 * «Показать ещё» под длинным списком: история грузится порциями, чтобы не держать
 * в памяти то, что никто не листает. Пока порция едет, кнопка ждёт.
 */
export function ShowMore({ onMore }: { onMore: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        setFailed(false);
        try {
          await onMore();
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }}
      className="btn self-center px-4 py-2 text-sm"
    >
      {failed ? t("Не загрузилось, ещё раз") : busy ? t("Загружаю…") : t("Показать ещё")}
    </button>
  );
}

/** Склеивает порции по дням: день на стыке двух порций остаётся одним. */
export function joinDays<T>(
  first: { day: string; records: T[] }[],
  next: { day: string; records: T[] }[],
) {
  const days = first.map((item) => ({ ...item, records: [...item.records] }));
  for (const item of next) {
    const last = days.at(-1);
    if (last?.day === item.day) last.records.push(...item.records);
    else days.push(item);
  }
  return days;
}
