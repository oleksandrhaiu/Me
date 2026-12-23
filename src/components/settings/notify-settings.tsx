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
import { hasGames } from "@/lib/rules/prefs";

const FIELD = "field w-auto min-w-28 py-2 tabular-nums";

/** Все уведомления по разделам, как в Todoist и TickTick: каждое включается отдельно. */
export function NotifySettings() {
  const { prefs, change } = usePrefs();
  const { notify, pointsMode } = prefs;
  const set = (patch: Partial<NotifyPrefs>) => void change({ notify: { ...notify, ...patch } });

  const row = (kind: NotifyKind, label: string, note: ReactNode) => (
    <Switch
      label={label}
      note={note}
      checked={notify[kind]}
      onChange={(on) => set({ [kind]: on })}
    />
  );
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
          note={t(
            "Ничего не приходит, даже напоминания. План на день и заявки в друзья придут сразу после",
          )}
          checked={notify.quiet}
          onChange={(quiet) => set({ quiet })}
        />
        <Unfold show={notify.quiet}>
          {time("quietFrom", t("Начало"))}
          {time("quietTo", t("Конец"))}
        </Unfold>
      </SettingGroup>

      <SettingGroup title={t("Задачи")}>
        {row("task", t("Напоминания о задачах"), t("В то время, которое выбрано у задачи"))}
        <Unfold show={notify.task} className="row-line">
          <SettingRow
            title={t("Напоминать самому")}
            note={t("Когда у новой задачи есть время, а напоминание не выбрано")}
            field
          >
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
        {row("daily", t("План на день"), t("Что на сегодня и что просрочено, каждое утро"))}
        <Unfold show={notify.daily}>{time("dailyAt", t("Когда присылать план"))}</Unfold>
      </SettingGroup>

      <SettingGroup title={t("Привычки")}>
        {row("habit", t("Напоминания о привычках"), t("В то время, которое выбрано у привычки"))}
        {row("habitsLeft", t("Что осталось отметить"), t("Раз за вечер, если отмечены не все"))}
        <Unfold show={notify.habitsLeft}>
          {time("habitsAt", t("Когда напомнить о привычках"))}
        </Unfold>
      </SettingGroup>

      <SettingGroup title={t("Фокус")}>
        {row("focus", t("Фокус завершён"), t("Время таймера вышло, пора на перерыв"))}
      </SettingGroup>

      <SettingGroup title={t("Сон")}>
        {row("bed", t("Скоро спать"), t("Когда уже можно отметить отбой"))}
        {row("bedClosing", t("Пора спать"), t("За полчаса до конца окна отбоя"))}
        {row("wake", t("Доброе утро"), t("Когда пора отметить подъём"))}
      </SettingGroup>

      <SettingGroup title={t("Друзья")}>
        {row("friends", t("Заявка в друзья"), t("Когда тебя зовут в друзья"))}
      </SettingGroup>

      {hasGames(pointsMode) && (
        <SettingGroup
          title={t("Игры")}
          note={t("Окно «Время вышло» в самом приложении останется в любом случае.")}
        >
          {pointsMode === "points" && (
            <>
              {row("tasksLeft", t("До игр немного"), t("С 17 до 20, если очков пока не хватает"))}
              {row("gate", t("Можно поиграть"), t("Когда очков хватило и игры открылись"))}
            </>
          )}
          {row("session", t("Игра скоро закончится"), t("За 10 и за 2 минуты до конца"))}
          {row("sessionEnd", t("Время вышло"), t("Когда время игры закончилось"))}
        </SettingGroup>
      )}
    </>
  );
}
