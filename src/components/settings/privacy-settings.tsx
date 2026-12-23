"use client";

import { Switch } from "@/components/switch";
import { t } from "@/lib/i18n";
import { hasPoints } from "@/lib/rules/prefs";
import type { PrivacyKey } from "@/lib/rules/privacy";
import { SettingGroup } from "./group";
import { usePrefs } from "./prefs-settings";

/** Что видят друзья и что — остальные. Себе человек видит всё. */
export function PrivacySettings() {
  const { prefs, change } = usePrefs();
  const { privacy } = prefs;
  const row = (key: PrivacyKey, label: string, note: string) => (
    <Switch
      label={label}
      note={note}
      checked={privacy[key]}
      onChange={(on) => void change({ privacy: { ...privacy, [key]: on } })}
    />
  );
  return (
    <>
      <SettingGroup
        title={t("Видят друзья")}
        note={t(
          "Названий задач и привычек не видит никто. Только в совместной привычке её участники видят отметки друг друга",
        )}
      >
        {row("tasks", t("Задачи"), t("Сколько сделано и сколько дней подряд"))}
        {row("habits", t("Привычки"), t("Сколько отмечено, дни подряд и процент выполнения"))}
        {hasPoints(prefs.pointsMode) && row("points", t("Очки"), t("Сколько набрано"))}
        {row("activity", t("Активность"), t("Квадратики по дням. Скрытое выше в них не входит"))}
      </SettingGroup>
      <SettingGroup title={t("Видят все остальные")} note={t("Почту не видит никто")}>
        {row("profile", t("Фото и «О себе»"), t("Если выключить, видно только имя"))}
        {row("search", t("Меня в поиске"), t("Если выключить, по имени найдут только друзья"))}
      </SettingGroup>
    </>
  );
}
