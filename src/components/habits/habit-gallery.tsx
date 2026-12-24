"use client";

import { useRef } from "react";
import { Icon, ICONS } from "@/components/icon";
import { useToday } from "@/components/today/today-provider";
import { scheduleLabel } from "@/components/today/weekdays";
import { t } from "@/lib/i18n";
import { PILL } from "./form-parts";
import { goalLabel } from "./habit-goal";
import { habitTint } from "./habit-look";
import { templateGroups, type HabitTemplate } from "./habit-templates";

const plain = (name: string) => name.trim().toLowerCase();

/** Как отмечать, одной строкой: цель, связь со сном или дни. */
const planOf = ({ link, goal, unit, weekdays = null }: HabitTemplate) =>
  link ? t("Отмечается сама") : (goalLabel({ goal, unit }) ?? scheduleLabel(weekdays));

/** С чего начать новую привычку: своя с нуля или готовая. Готовую перед добавлением можно поправить. */
export function HabitGallery({ onPick }: { onPick: (template: HabitTemplate | null) => void }) {
  const { habits } = useToday().state;
  const list = useRef<HTMLDivElement>(null);
  const names = new Set(habits.map(({ name }) => plain(name)));
  const groups = templateGroups();
  // Привычка сна бывает одна, вторую сервер не примет.
  const has = ({ name, link }: HabitTemplate) =>
    link ? habits.some((habit) => habit.link === link) : names.has(plain(name));

  return (
    <div ref={list} className="flex flex-col gap-5">
      <button
        type="button"
        onClick={() => onPick(null)}
        className="flex min-h-16 items-center gap-3 rounded-card bg-primary/15 px-3 text-left transition-colors hover:bg-primary/25"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary text-background">
          <Icon path={ICONS.plus} className="size-5" />
        </span>
        <span className="min-w-0 flex-1 font-semibold">{t("Своя привычка")}</span>
        <Icon path={ICONS.next} className="size-4 text-muted" />
      </button>

      {/* Темы остаются сверху, пока листают. Палец крутит ряд, а не тянет лист. */}
      <div
        data-grip
        role="group"
        aria-label={t("Темы")}
        className="sticky top-0 z-10 -mx-5 flex gap-1.5 overflow-x-auto bg-pane px-5 py-2 [scrollbar-width:none] md:-mx-6 md:flex-wrap md:px-6"
      >
        {groups.map(({ key, title }) => (
          <button
            key={key}
            type="button"
            onClick={() =>
              list.current
                ?.querySelector(`[data-group=${key}]`)
                ?.scrollIntoView({ block: "start", behavior: "smooth" })
            }
            className={`${PILL} shrink-0 whitespace-nowrap`}
          >
            {title}
          </button>
        ))}
      </div>

      {groups.map(({ key, title, items }) => (
        <section
          key={key}
          data-group={key}
          aria-label={title}
          className="scroll-mt-16 md:scroll-mt-24"
        >
          <h3 className="group-title px-1 pb-2">{title}</h3>
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const added = has(item);
              return (
                <button
                  key={item.name}
                  type="button"
                  disabled={added}
                  onClick={() => onPick(item)}
                  style={habitTint(item.color)}
                  className="card relative flex min-h-28 flex-col gap-2 p-3 text-left transition-colors enabled:hover:bg-done/15 enabled:active:bg-done/20 disabled:opacity-50"
                >
                  <span className="grid size-9 place-items-center rounded-control bg-done/25 text-xl leading-none">
                    <span aria-hidden className="emoji-mark">
                      {item.emoji}
                    </span>
                  </span>
                  {added && (
                    <Icon path={ICONS.check} className="absolute top-3 right-3 size-4 text-done" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm leading-tight font-semibold">{item.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {added ? t("Уже есть") : planOf(item)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
