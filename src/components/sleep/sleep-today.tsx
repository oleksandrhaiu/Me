"use client";

import Link from "next/link";
import { Icon, ICONS } from "@/components/icon";
import { formatDuration, formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import type { Coach } from "@/lib/rules/sleep-plan";

type Key = Coach["plan"][number]["key"];

/** План до утра: что и когда сделать и зачем. Прошедшее пропадает. */
export function SleepToday({ coach }: { coach: Coach }) {
  const { state } = useToday();
  const words: Record<Key, { icon: string; title: string; why: string; guide?: string }> = {
    nap: {
      icon: ICONS.leaf,
      title: t("Вздремни до этого времени"),
      why: t("10–20 минут, с будильником. Позже — помешает уснуть вечером"),
      guide: "naps",
    },
    coffee: {
      icon: ICONS.coffee,
      title: t("Последний кофе"),
      why: t("Выпитый позже, он укорачивает ночь"),
      guide: "coffee",
    },
    dim: {
      icon: ICONS.noScreen,
      title: t("Убавь свет, отложи телефон"),
      why: t("Яркий свет вечером отодвигает сон"),
      guide: "evening",
    },
    bed: {
      icon: ICONS.moon,
      title: t("Ложись"),
      why: t("Успеешь поспать {0}", formatDuration(coach.sleep)),
      guide: "fall-asleep",
    },
    wake: {
      icon: ICONS.sun,
      title: t("Вставай и сразу на свет"),
      why:
        coach.kind === "late" && coach.sleepIn && !coach.rescue
          ? t(
              "Можно доспать до {0}, но не позже",
              formatTime(coach.sleepIn.toISOString(), state.timeZone),
            )
          : t("Дневной свет утром помогает вечером уснуть раньше"),
      guide: "wake-up",
    },
  };

  return (
    <section aria-label={t("План до утра")}>
      <h2 className="section-title flex min-h-9 items-center">{t("План до утра")}</h2>
      <ol className="mt-2">
        {coach.plan.map(({ key, at }) => {
          const { icon, title, why, guide } = words[key];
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
                <span className="min-w-0">
                  <span className="block font-bold">{title}</span>
                  <span className="block text-sm text-muted">{why}</span>
                </span>
                <Icon path={ICONS.next} className="size-3.5 text-muted" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
