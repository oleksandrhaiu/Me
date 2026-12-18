import { t } from "@/lib/i18n";
import type { ReactNode } from "react";

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-muted">{children}</p>;
}

export function Loading({ error }: { error?: string }) {
  if (error) return <Empty>{error}</Empty>;
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {t("Загрузка")}
      </p>
      {[0, 1, 2].map((index) => (
        <div key={index} aria-hidden className="skeleton-in">
          <div className="skeleton h-16 rounded-control" />
        </div>
      ))}
    </div>
  );
}
