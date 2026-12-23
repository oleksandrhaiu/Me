"use client";

import { Reorder, useDragControls } from "motion/react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { SettingGroup, SettingRow } from "@/components/settings/group";
import { usePrefs } from "@/components/settings/prefs-settings";
import { Switch } from "@/components/switch";
import { useToday } from "@/components/today/today-provider";
import { periodLabel, scheduleLabel } from "@/components/today/weekdays";
import { t } from "@/lib/i18n";
import { withEmoji } from "@/lib/rules/emoji";
import type { NotifyPrefs } from "@/lib/rules/notify-prefs";
import { withHabitOrder } from "@/lib/rules/optimistic";
import type { TodayHabit } from "@/lib/today/types";
import { HabitDialog } from "./habit-form";
import { goalLabel } from "./habit-goal";
import { partLabel } from "./habit-look";
import { LINKS } from "./habit-sleep";

/** На компьютере настройка привычек — окном, на телефоне — листом из капсулы. */
export function HabitSettingsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title={t("Настройка привычек")} onClose={onClose}>
      <div className="mt-4">
        <HabitSettings />
      </div>
    </Modal>
  );
}

/** Порядок привычек, правка каждой нажатием и общее для всех. */
export function HabitSettings() {
  const { state, act } = useToday();
  const { prefs, change } = usePrefs();
  const { notify } = prefs;
  const setNotify = (patch: Partial<NotifyPrefs>) =>
    void change({ notify: { ...notify, ...patch } });
  const [editing, setEditing] = useState<TodayHabit | null>(null);
  // Пока тащат, порядок живёт здесь. На сервер он уходит, когда привычку отпустили.
  const [dragged, setDragged] = useState<string[] | null>(null);
  const ids = dragged ?? state.habits.map(({ id }) => id);
  const habits = ids.flatMap((id) => state.habits.find((habit) => habit.id === id) ?? []);

  function commit(order: string[]) {
    setDragged(null);
    act("PUT", "/api/habits", { order }, withHabitOrder(order));
  }
  function step(id: string, by: number) {
    const index = ids.indexOf(id);
    if (index + by < 0 || index + by >= ids.length) return;
    commit(ids.toSpliced(index, 1).toSpliced(index + by, 0, id));
  }

  return (
    <div className="flex flex-col gap-5">
      {habits.length > 0 && (
        <SettingGroup note={t("Потяни за ручку, чтобы переставить. Нажми, чтобы изменить")}>
          <Reorder.Group axis="y" values={ids} onReorder={setDragged}>
            {habits.map((habit) => (
              <Row
                key={habit.id}
                habit={habit}
                onStep={(by) => step(habit.id, by)}
                onDrop={() => dragged && commit(dragged)}
                onOpen={() => setEditing(habit)}
              />
            ))}
          </Reorder.Group>
        </SettingGroup>
      )}
      <SettingGroup title={t("Для всех привычек")}>
        <Switch
          label={t("Привычки в «Сегодня»")}
          note={t("Иначе они только в своём разделе")}
          checked={prefs.habitsInToday}
          onChange={(habitsInToday) => void change({ habitsInToday })}
        />
        <Switch
          label={t("Что осталось отметить")}
          note={t("Раз за вечер, если отмечены не все")}
          checked={notify.habitsLeft}
          onChange={(habitsLeft) => setNotify({ habitsLeft })}
        />
        {notify.habitsLeft && (
          <SettingRow title={t("Когда напомнить о привычках")} field>
            <input
              type="time"
              value={notify.habitsAt}
              onChange={(event) =>
                event.target.value && setNotify({ habitsAt: event.target.value })
              }
              className="field w-auto min-w-28 py-2 tabular-nums"
            />
          </SettingRow>
        )}
      </SettingGroup>
      {/* Вне листа: палец в окне не должен тянуть лист под ним. */}
      {editing &&
        createPortal(
          <HabitDialog habit={editing} onClose={() => setEditing(null)} />,
          document.body,
        )}
    </div>
  );
}

function Row({
  habit,
  onStep,
  onDrop,
  onOpen,
}: {
  habit: TodayHabit;
  onStep: (by: number) => void;
  onDrop: () => void;
  onOpen: () => void;
}) {
  const { dayDate } = useToday().state;
  const controls = useDragControls();
  const link = LINKS.find(({ key }) => key === habit.link);
  return (
    <Reorder.Item
      value={habit.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ backgroundColor: "var(--color-raised)" }}
      className="row-line flex items-center rounded-control"
    >
      <button
        type="button"
        data-grip
        aria-label={t("Переставить: {0}. Стрелки вверх и вниз", habit.name)}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          onStep(by);
        }}
        className="grid h-14 w-11 shrink-0 cursor-grab touch-none place-items-center text-muted/60 transition-colors hover:text-foreground"
      >
        <Icon path={ICONS.grip} className="size-4.5 [stroke-width:2.2]" />
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-control pr-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{withEmoji(habit)}</span>
          <span className="block truncate text-sm text-muted">
            {[
              goalLabel(habit),
              habit.part && partLabel(habit.part),
              scheduleLabel(habit.weekdays),
              periodLabel(habit, dayDate),
              link?.label(),
              habit.remind,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <Icon path={ICONS.next} className="size-4 text-muted" />
      </button>
    </Reorder.Item>
  );
}
