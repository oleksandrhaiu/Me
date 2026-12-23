"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { iconUrl, onIconChange, onWindows, pickIcon, savedIcon } from "@/components/desktop-icon";
import { desktopVersion, inDesktopApp } from "@/lib/desktop";
import { t } from "@/lib/i18n";
import type { DesktopIcon } from "@/lib/rules/app-icon";
import { DEFAULT_THEME, modeOf, type Theme, THEMES } from "@/lib/rules/appearance";
import { ICON_SINCE, isOlder } from "@/lib/rules/desktop";
import { SettingGroup } from "./group";
import { THEME_NAMES } from "./theme-names";

/** Иконка приложения для Mac и Windows. В браузере этой группы нет. */
export function DesktopIconSettings({ theme, accent }: { theme: Theme; accent: string | null }) {
  // null — ещё не знаем или это не приложение.
  const [ready, setReady] = useState<"yes" | "old" | null>(null);
  const icon = useSyncExternalStore<DesktopIcon>(onIconChange, savedIcon, () => DEFAULT_THEME);
  useEffect(() => {
    if (!inDesktopApp()) return;
    void desktopVersion().then((version) =>
      setReady(version && !isOlder(version, ICON_SINCE) ? "yes" : "old"),
    );
  }, []);
  if (!ready) return null;
  if (ready === "old") {
    return (
      <SettingGroup title={t("Иконка приложения")}>
        <p className="p-3 text-sm text-muted">
          {t("Можно будет сменить, когда обновишь приложение до {0}", ICON_SINCE)}
        </p>
      </SettingGroup>
    );
  }

  // В Windows подложки нет, и светлая пара отличалась бы от тёмной едва заметно.
  const themes = THEMES.filter(({ key }) => !onWindows() || modeOf(key) === "dark");
  const option = (key: DesktopIcon, name: string, url: string) => {
    const on = icon === key;
    return (
      <button
        key={key}
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => pickIcon(key, theme, accent)}
        className={`flex flex-col items-center gap-1 rounded-control p-2 transition-colors ${
          on ? "bg-foreground/10" : "hover:bg-foreground/5"
        }`}
      >
        {/* Рисунок собран здесь же, загружать нечего. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" draggable={false} className="size-14" />
        <span
          className={`w-full truncate text-center text-xs font-semibold ${on ? "" : "text-muted"}`}
        >
          {name}
        </span>
      </button>
    );
  };
  return (
    <SettingGroup
      title={t("Иконка приложения")}
      note={t("Только на этом компьютере и пока Gloria запущена. После выхода вернётся обычная")}
    >
      <div
        role="radiogroup"
        aria-label={t("Иконка приложения")}
        className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1 p-2"
      >
        {option("theme", t("Как тема"), iconUrl(theme, accent))}
        {themes.map(({ key }) => option(key, THEME_NAMES[key](), iconUrl(key, null)))}
      </div>
    </SettingGroup>
  );
}
