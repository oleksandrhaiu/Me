"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Segments } from "@/components/segments";
import { useKeyboard } from "@/components/today/mobile-add";
import { useToday } from "@/components/today/today-provider";
import { weekdaysLabel, WeekdayPicker } from "@/components/today/weekdays";
import type { Weekdays } from "@/lib/rules/habit-days";
import { withHabit } from "@/lib/rules/optimistic";
import { LINKS } from "./habit-sleep";

type Link = (typeof LINKS)[number]["key"];

/**
 * Новая привычка на телефоне: круглая «+» справа над меню, как у дел. Нажал — снизу выезжает
 * форма: название, дни недели и как отмечать — руками или сама по экрану сна.
 */
export function HabitAdd() {
  const { state, act, openHabit, habitId } = useToday();
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [weekdays, setWeekdays] = useState<Weekdays>(null);
  const [link, setLink] = useState<Link>("none");
  const [name, setName] = useState("");
  const keyboard = useKeyboard(open);
  // Привычка «Режим сна» бывает одна: если она есть, второй такой не предлагаем.
  const links = LINKS.filter(
    ({ key }) => key === "none" || !state.habits.some((habit) => habit.link === key),
  );

  function close() {
    setOpen(false);
    setName("");
    setWeekdays(null);
    setLink("none");
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = name.trim();
    if (!title) return;
    const id = crypto.randomUUID();
    const linked = link === "none" ? null : link;
    act(
      "POST",
      "/api/habits",
      { id, name: title, weekdays, link: linked },
      withHabit(id, title, weekdays, linked),
    );
    close();
    // Сразу открываем карточку: там календарь, друзья и всё остальное.
    openHabit(id);
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onPointerDown={close}
            data-overlay="always"
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-black/50 md:hidden"
          />
        )}
      </AnimatePresence>
      {/* Открыта карточка привычки — кнопка её не перекрывает. */}
      {!open && !habitId && (
        <button
          type="button"
          aria-label={t("Новая привычка")}
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-primary text-background shadow-lg shadow-black/40 transition active:scale-95 md:hidden"
        >
          <Icon path={ICONS.plus} className="size-6 [stroke-width:2.2]" />
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.form
            onSubmit={add}
            aria-label={t("Новая привычка")}
            initial={{ y: still ? 0 : 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: still ? 0 : 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ marginBottom: keyboard }}
            className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 flex flex-col gap-5 rounded-card bg-raised/95 p-4 shadow-2xl shadow-black/60 backdrop-blur-xl md:hidden"
          >
            <input
              aria-label={t("Название")}
              placeholder={t("Например, зарядка")}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && close()}
              maxLength={60}
              autoFocus
              autoComplete="off"
              enterKeyHint="done"
              className="bg-transparent text-lg font-semibold outline-none placeholder:font-normal placeholder:text-muted"
            />
            <section aria-label={t("Дни недели")} className="flex flex-col gap-2">
              <p className="text-sm text-muted">{weekdaysLabel(weekdays)}</p>
              <WeekdayPicker value={weekdays} onChange={setWeekdays} />
            </section>
            {links.length > 1 && (
              <section aria-label={t("Как отмечать")} className="flex flex-col gap-2">
                <Segments
                  label={t("Как отмечать")}
                  options={links.map(({ key, label }) => ({ key, label: label() }))}
                  value={link}
                  onChange={setLink}
                  className="self-start"
                />
                <p className="text-sm text-muted">
                  {LINKS.find(({ key }) => key === link)?.note()}
                </p>
              </section>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className="btn px-4 py-2.5">
                {t("Отмена")}
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="btn btn-primary px-5 py-2.5 disabled:opacity-40"
              >
                {t("Добавить")}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </>
  );
}
