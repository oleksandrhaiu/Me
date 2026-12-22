"use client";

import Link from "next/link";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { guides } from "./guides";

/** Статьи о сне. Первыми — те, что подходят к прошлым ночам и ответам теста. */
export function SleepGuides({ suited }: { suited: string[] }) {
  const place = (slug: string) => {
    const index = suited.indexOf(slug);
    return index < 0 ? suited.length : index;
  };
  const all = guides().toSorted((a, b) => place(a.slug) - place(b.slug));

  return (
    <section aria-label={t("Советы")} className="flex flex-col gap-4">
      <h2 className="section-title">{t("Советы")}</h2>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {all.map(({ slug, icon, title, about }) => {
          const mine = suited.includes(slug);
          return (
            <li key={slug}>
              <Link
                href={`/sleep/guides/${slug}`}
                className="-mx-3 flex items-center gap-3.5 rounded-control px-3 py-3 transition-colors hover:bg-foreground/5"
              >
                <span
                  aria-hidden
                  className={`grid size-10 shrink-0 place-items-center rounded-full ${
                    mine ? "bg-primary/20 text-primary" : "bg-foreground/6 text-muted"
                  }`}
                >
                  <Icon path={icon} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{title}</span>
                  <span className="block text-sm text-muted">{about}</span>
                </span>
                <Icon path={ICONS.next} className="size-3.5 text-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
