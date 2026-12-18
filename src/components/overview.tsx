import { t } from "@/lib/i18n";
import type { ReactNode } from "react";

/** Четыре числа о разделе. Число крупное, подпись тихая. */
export function Overview({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <section aria-label={t("Обзор")} className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t("Обзор")}</h2>
      <dl className="grid grid-cols-2 gap-2">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 rounded-control bg-white/5 px-3.5 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-xl leading-tight font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
