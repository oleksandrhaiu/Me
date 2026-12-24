import { t } from "@/lib/i18n";
import type { ReactNode } from "react";

/** Четыре числа о разделе. Число крупное, подпись тихая. */
export function Overview({
  items,
  bare = false,
}: {
  items: [label: string, value: ReactNode][];
  /** Без заголовка: его уже сказала вкладка. */
  bare?: boolean;
}) {
  return (
    <section aria-label={t("Обзор")} className="flex flex-col gap-3">
      {!bare && <h2 className="section-title">{t("Обзор")}</h2>}
      {/* Одна плитка, числа делят тонкие линии: четыре одинаковые карточки читаются шаблоном. */}
      <dl className="grid grid-cols-2 card overflow-hidden">
        {items.map(([label, value], index) => (
          <div
            key={label}
            className={`flex flex-col gap-1 border-foreground/6 px-4 py-3.5 ${index % 2 === 0 ? "border-r" : ""} ${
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
