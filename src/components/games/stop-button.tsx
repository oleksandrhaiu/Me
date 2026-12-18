"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useAction } from "@/components/today/today-provider";

export function StopButton({ className = "btn" }: { className?: string }) {
  const { run, pending, error } = useAction();
  const router = useRouter();

  async function stop() {
    // Экран прогресса показывает сыгранное время, его копия устарела.
    if (await run("POST", "/api/session/stop")) router.refresh();
  }

  return (
    <>
      <button type="button" disabled={pending} onClick={stop} className={className}>
        {pending ? t("Завершаем…") : t("Завершить")}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
