"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { useRemote } from "@/components/people/remote";
import { focusable } from "@/components/today/lists";
import { useToday } from "@/components/today/today-provider";
import type { DayDetails } from "@/lib/progress/types";

/** Столько помещается в названии записи. */
const MAX_TITLE = 100;

/** Над чем работал: дело из списка или своё название. Сделанные в тот день стоят первыми. */
export function TaskField({
  title,
  taskId,
  day,
  onTask,
}: {
  title: string;
  taskId: string | null;
  day: string;
  onTask: (id: string | null) => void;
}) {
  const { state } = useToday();
  const { data } = useRemote<DayDetails>(`/api/day/${day}`);
  const [text, setText] = useState(title);
  // Список открывается сам только по нажатию на поле или по набору, не при открытии окна.
  const [open, setOpen] = useState(false);

  const tasks = new Map(
    [...(data?.tasks ?? []), ...focusable(state.tasks, state.dayDate)].map((task) => [
      task.id,
      task.title,
    ]),
  );
  const done = new Set(data?.tasks.map(({ id }) => id));
  const query = taskId ? "" : text.trim().toLowerCase();
  const found = [...tasks].filter(([, name]) => name.toLowerCase().includes(query));

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className="flex flex-col"
    >
      <div className="relative">
        <input
          name="title"
          aria-label={t("Над чем работал")}
          placeholder={t("Над чем работал")}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onTask(null);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") setOpen(true);
            if (event.key === "Escape" && open) {
              event.stopPropagation();
              setOpen(false);
            }
          }}
          maxLength={MAX_TITLE}
          autoComplete="off"
          autoFocus={!title}
          required
          className="field pr-10"
        />
        {taskId && (
          <span title={t("Задача из списка")} className="absolute top-3.5 right-3.5 text-success">
            <Icon path={ICONS.check} className="size-4 [stroke-width:2.2]" />
            <span className="sr-only">{t("Задача из списка")}</span>
          </span>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && found.length > 0 && (
          <motion.ul
            aria-label={t("Задачи")}
            // Внутри окна, а раскрывается плавно: поля ниже съезжают мягко, а не прыгают.
            initial={{ height: 0, opacity: 0, marginTop: 0 }}
            animate={{ height: "auto", opacity: 1, marginTop: 6 }}
            exit={{ height: 0, opacity: 0, marginTop: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="flex max-h-48 flex-col overflow-y-auto overscroll-contain rounded-control bg-foreground/4 p-1 [scrollbar-width:thin]"
          >
            {found.map(([id, name]) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={id === taskId}
                  // Иначе Safari уводит фокус раньше нажатия, и список закрывается.
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setText(name.slice(0, MAX_TITLE));
                    onTask(id);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors hover:bg-foreground/8 aria-pressed:bg-primary/20 pointer-coarse:py-3"
                >
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  {done.has(id) && (
                    <span className="text-xs font-normal text-muted">{t("сделано")}</span>
                  )}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
