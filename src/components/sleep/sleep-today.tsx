"use client";

import Link from "next/link";
import { Icon, ICONS } from "@/components/icon";
import { formatDuration, formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import type { Coach } from "@/lib/rules/sleep-plan";

type Key = Coach["plan"][number]["key"];

/** План до утра: что и когда сделать, зачем — в статье по нажатию. Прошедшее пропадает. */
export function SleepToday({ coach }: { coach: Coach }) {
  const { state } = useToday();
  const words: Record<Key, { icon: string; title: string; note?: string; guide?: string }> = {
    nap: {
      icon: ICONS.leaf,
      title: t("Вздремни до этого времени"),
      note: t("10–20 минут"),
      guide: "naps",
    },
    coffee: {
      icon: ICONS.coffee,
      title: t("Последний кофе"),
      guide: "coffee",
    },
    dim: {
      icon: ICONS.noScreen,
      title: t("Убавь свет, отложи телефон"),
      guide: "evening",
    },
    bed: {
      icon: ICONS.moon,
      title: t("Ложись"),
      note: t("{0} сна", formatDuration(coach.sleep)),
      guide: "fall-asleep",
    },
    wake: {
      icon: ICONS.sun,
      title: t("Вставай и сразу на свет"),
      note:
        coach.kind === "late" && coach.sleepIn && !coach.rescue
          ? t("не позже {0}", formatTime(coach.sleepIn.toISOString(), state.timeZone))
          : undefined,
      guide: "wake-up",
    },
  };

  // К ночи остаётся одно: тогда оно крупно и занимает всю карточку рядом с графиком.
  const [only] = coach.plan;
  if (coach.plan.length === 1) {
    const { icon, title, note, guide } = words[only.key];
    return (
      <section aria-label={t("План до утра")} className="group-card grid p-0">
        <Link
          href={`/sleep/guides/${guide}`}
          className="flex flex-col rounded-card p-4 transition-colors hover:bg-foreground/4 md:p-5"
        >
          <span className="flex min-h-9 items-center justify-between">
            <span className="section-title">{t("План до утра")}</span>
            <Icon path={ICONS.next} className="size-3.5 text-muted" />
          </span>
          <span className="mt-auto flex items-center gap-2.5 pt-3 text-4xl leading-tight font-extrabold tabular-nums">
            {formatTime(only.at.toISOString(), state.timeZone)}
            <Icon path={icon} className="size-6 text-amber" />
          </span>
          <span className="mt-0.5 text-muted">{[title, note].filter(Boolean).join(", ")}</span>
        </Link>
      </section>
    );
  }

  return (
    <section aria-label={t("План до утра")} className="group-card p-4 md:p-5">
      <h2 className="section-title flex min-h-9 items-center">{t("План до утра")}</h2>
      <ol className="mt-1">
        {coach.plan.map(({ key, at }) => {
          const { icon, title, note, guide } = words[key];
          return (
            <li key={key} className="row-line">
              <Link
                href={`/sleep/guides/${guide}`}
                className="-mx-3 grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-3 py-3 transition-colors hover:bg-foreground/5"
              >
                <span className="text-lg font-extrabold tabular-nums">
                  {formatTime(at.toISOString(), state.timeZone)}
                </span>
                <Icon path={icon} className="size-5 text-muted" />
                <span className="min-w-0 font-semibold">
                  {title}
                  {note && (
                    <span className="block text-sm font-normal text-muted tabular-nums lg:hidden">
                      {note}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-2 text-sm text-muted tabular-nums">
                  <span className="max-lg:hidden">{note}</span>
                  <Icon path={ICONS.next} className="size-3.5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
