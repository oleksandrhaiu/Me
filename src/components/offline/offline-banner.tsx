"use client";

import { useOnline, useQueue } from "./queue";

export function OfflineBanner() {
  const online = useOnline();
  const waiting = useQueue().length;
  if (online && waiting === 0) return null;

  return (
    <p role="status" className="card mb-6 px-4 py-3 text-sm text-muted">
      {!online && "Нет сети. Задачи и привычки можно отмечать, для сна и игр нужна связь. "}
      {waiting > 0 && `Ожидает отправки: ${waiting}`}
    </p>
  );
}
