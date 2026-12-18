"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { LightBorder } from "@/components/light-border";
import { withTask } from "@/lib/rules/optimistic";
import type { Difficulty } from "@/lib/rules/points";
import type { Priority } from "@/lib/rules/tasks";
import { DayMenu, DifficultyMenu, PriorityMenu } from "./task-menus";
import type { Schedule } from "./task-options";
import { useToday } from "./today-provider";

/** Плавно раздвигает место. Пока едет, лишнее обрезано, потом видны выпадающие списки. */
function Reveal({ children }: { children: ReactNode }) {
  const [settled, setSettled] = useState(false);
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      onAnimationComplete={() => setSettled(true)}
      className={settled ? "" : "overflow-hidden"}
    >
      {children}
    </motion.div>
  );
}

/**
 * Строка добавления. Дата, приоритет и сложность выезжают, когда начинаешь писать.
 * Enter сохраняет, и сразу можно писать следующее.
 */
export function TaskAdd({
  defaultDay,
  listId,
  tags,
}: {
  defaultDay: string | null;
  listId: string | null;
  tags: string[];
}) {
  const { act } = useToday();
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [schedule, setSchedule] = useState<Schedule>({ day: defaultDay });
  const { day } = schedule;
  const [priority, setPriority] = useState<Priority>(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");

  useEffect(() => {
    if (!open) return;
    // Не blur: Safari не даёт кнопкам фокус, и панель закрывалась бы до нажатия.
    const onLeave = (event: Event) => {
      const form = ref.current;
      if (!form || form.contains(event.target as Node)) return;
      if (!form.querySelector("input")?.value.trim()) setOpen(false);
    };
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    return () => {
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
    };
  }, [open]);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.querySelector("input");
    const title = input?.value.trim();
    if (!title) return;
    const task = {
      id: crypto.randomUUID(),
      title,
      difficulty,
      priority,
      ...schedule,
      day,
      listId,
      tags,
    };
    act("POST", "/api/tasks", task, withTask(task));
    form.reset();
    input?.focus();
    setPriority(0);
    setDifficulty("medium");
    setSchedule({ day: defaultDay });
  }

  return (
    <form
      ref={ref}
      onSubmit={add}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        setOpen(false);
        (event.target as HTMLElement).blur();
      }}
      className="group/add relative isolate z-10 rounded-card p-2.5 transition-shadow duration-300 focus-within:shadow-[0_0_1.75rem_-0.75rem] focus-within:shadow-primary/45"
    >
      {/* В покое рамка едва видна, при фокусе по ней бежит свет. */}
      <LightBorder className="bg-white/10" light="opacity-0 group-focus-within/add:opacity-100" />
      <span aria-hidden className="absolute inset-0 -z-10 rounded-card bg-surface" />
      <label className="flex items-center gap-2 px-2.5">
        {/* Плюс отдельно от поля: курсор мигает после него, а не поверх. */}
        <Icon
          path={ICONS.plus}
          className="size-4 text-muted transition-colors group-focus-within/add:text-primary"
        />
        <input
          name="title"
          aria-label={t("Новая задача")}
          placeholder={t("Добавить задачу")}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={() => setOpen(true)}
          onInput={() => setOpen(true)}
          className="w-full bg-transparent py-1.5 caret-primary outline-none"
        />
      </label>
      <AnimatePresence initial={false}>
        {open && (
          <Reveal>
            <div className="flex flex-wrap items-center gap-x-1 pt-2.5">
              <DayMenu value={schedule} onChange={setSchedule} />
              <PriorityMenu value={priority} onChange={setPriority} />
              <DifficultyMenu value={difficulty} onChange={setDifficulty} day={day} />
              <button type="submit" className="btn btn-primary ml-auto px-3 py-2 text-sm">
                {t("Добавить")}
              </button>
            </div>
          </Reveal>
        )}
      </AnimatePresence>
    </form>
  );
}
