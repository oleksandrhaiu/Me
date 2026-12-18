import { t } from "@/lib/i18n";
import type { ReactNode } from "react";

/** Четыре числа о разделе. Число крупное, подпись тихая. */
export function Overview({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <section aria-label={t("Обзор")} className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t("Обзор")}</h2>
      {/* Одна плитка, числа делят тонкие линии: четыре одинаковые карточки читаются шаблоном. */}
      <dl className="grid grid-cols-2 overflow-hidden rounded-card bg-white/4">
        {items.map(([label, value], index) => (
          <div
            key={label}
            className={`flex flex-col gap-1 border-white/6 px-4 py-3.5 ${index % 2 === 0 ? "border-r" : ""} ${
              index < items.length - 2 ? "border-b" : ""
            }`}
          >
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-xl leading-tight font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
