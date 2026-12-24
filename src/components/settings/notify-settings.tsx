"use client";

import type { ReactNode } from "react";
import { Switch } from "@/components/switch";
import { remindLabel } from "@/components/today/task-options";
import { Unfold } from "@/components/unfold";
import { t } from "@/lib/i18n";
import type { NotifyKind, NotifyPrefs } from "@/lib/rules/notify-prefs";
import { REMINDS, type Remind } from "@/lib/rules/repeat";
import { SettingGroup, SettingRow } from "./group";
import { usePrefs } from "./prefs-settings";
import { hasGames, hasPoints } from "@/lib/rules/prefs";

const FIELD = "field w-auto min-w-28 py-2 tabular-nums";

/** Все уведомления по разделам, как в Todoist и TickTick: каждое включается отдельно. */
export function NotifySettings() {
  const { prefs, change } = usePrefs();
  const { notify, pointsMode } = prefs;
  const set = (patch: Partial<NotifyPrefs>) => void change({ notify: { ...notify, ...patch } });

  /** Один переключатель на несколько близких видов: отдельно их не выключают. */
  const row = (kinds: NotifyKind | NotifyKind[], label: string, note?: ReactNode) => {
    const list = [kinds].flat();
    return (
      <Switch
        label={label}
        note={note}
        checked={list.some((kind) => notify[kind])}
        onChange={(on) => set(Object.fromEntries(list.map((kind) => [kind, on])))}
      />
    );
  };
  const time = (key: "dailyAt" | "habitsAt" | "quietFrom" | "quietTo", title: string) => (
    <SettingRow title={title} field>
      <input
        type="time"
        value={notify[key]}
        onChange={(event) => event.target.value && set({ [key]: event.target.value })}
        className={FIELD}
      />
    </SettingRow>
  );

  return (
    <>
      <SettingGroup>
        <Switch
          label={t("Тихие часы")}
          note={t("Всё молчит. Задачи на утро и заявки в друзья придут после")}
          checked={notify.quiet}
          onChange={(quiet) => set({ quiet })}
        />
        <Unfold show={notify.quiet}>
          {time("quietFrom", t("Начало"))}
          {time("quietTo", t("Конец"))}
        </Unfold>
      </SettingGroup>

      <SettingGroup title={t("Задачи")}>
        {row("task", t("Напоминания о задачах"))}
        <Unfold show={notify.task} className="row-line">
          <SettingRow title={t("Напоминать о задаче со временем")} field>
            <select
              value={notify.autoRemind ?? ""}
              onChange={({ target }) =>
                set({ autoRemind: target.value === "" ? null : (Number(target.value) as Remind) })
              }
              className={FIELD}
            >
              <option value="">{t("Нет")}</option>
              {REMINDS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {remindLabel(minutes)}
                </option>
              ))}
            </select>
          </SettingRow>
        </Unfold>
        {row("daily", t("Задачи на утро"), t("Что на сегодня и что просрочено"))}
        <Unfold show={notify.daily}>{time("dailyAt", t("Во сколько"))}</Unfold>
      </SettingGroup>

      <SettingGroup title={t("Привычки")}>
        {row("habit", t("Напоминания о привычках"))}
        {row("habitsLeft", t("Что осталось отметить"))}
        <Unfold show={notify.habitsLeft}>{time("habitsAt", t("Во сколько"))}</Unfold>
      </SettingGroup>

      <SettingGroup title={t("Остальное")}>
        {row("focus", t("Фокус завершён"))}
        {row(
          ["bed", "bedClosing", "wake"],
          t("Отбой и подъём"),
          t("Когда пора ложиться и вставать"),
        )}
        {hasGames(pointsMode) &&
          row(
            ["tasksLeft", "gate", "session", "sessionEnd"],
            t("Время игр"),
            hasPoints(pointsMode)
              ? t("Когда игры открылись и когда время кончается")
              : t("Когда время кончается"),
          )}
        {row("friends", t("Заявка в друзья"))}
      </SettingGroup>
    </>
  );
}
