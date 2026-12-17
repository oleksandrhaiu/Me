import Image from "next/image";
import type { ReactNode } from "react";
import { coverOf } from "@/lib/rules/roadmap-cover";

/** Карточка карты: картинка по теме, название, что дальше и этапы полоской. */
export function MapCard({
  title,
  emoji,
  note,
  stages,
  children,
}: {
  title: string;
  emoji: string | null;
  note: string;
  /** Изученная доля каждого этапа. */
  stages: number[];
  children?: ReactNode;
}) {
  return (
    <span className="relative isolate flex h-full min-h-52 flex-col overflow-hidden rounded-card bg-surface p-5 transition-[translate,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-2xl group-hover:shadow-black/50">
      <Image
        src={coverOf(title)}
        alt=""
        fill
        sizes="(min-width: 40rem) 32rem, 100vw"
        className="-z-20 object-cover transition-transform duration-700 ease-out group-hover:scale-105"
      />
      {/* Низ тёмный, чтобы текст читался на любой картинке. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 rounded-card bg-linear-to-t from-background via-background/75 to-background/10 ring-1 ring-white/10 ring-inset"
      />
      <span className="mt-auto pt-20 text-2xl leading-tight font-extrabold break-words">
        {emoji && (
          <span aria-hidden className="mr-2">
            {emoji}
          </span>
        )}
        {title}
      </span>
      <span className="mt-1 flex items-baseline justify-between gap-3 text-sm text-foreground/75">
        <span className="truncate">{note}</span>
        {children}
      </span>
      <span aria-hidden className="mt-4 flex h-1.5 gap-1">
        {stages.map((part, index) => (
          <span key={index} className="flex-1 overflow-hidden rounded-full bg-white/20">
            <span
              style={{ width: `${part * 100}%` }}
              className="block h-full rounded-full bg-success"
            />
          </span>
        ))}
      </span>
    </span>
  );
}
