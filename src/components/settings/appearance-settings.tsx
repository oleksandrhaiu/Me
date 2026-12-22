"use client";

import { useEffect, useRef, useState } from "react";
import { applyNow, previewAccent } from "@/components/appearance";
import { Segments } from "@/components/segments";
import { Check } from "@/components/today/check";
import { PointsMark } from "@/components/today/difficulty";
import { PRIORITY_CHECK } from "@/components/today/task-row";
import { t } from "@/lib/i18n";
import { findTheme, type Look, LOOKS, readableAccent, type Theme } from "@/lib/rules/appearance";
import { SettingGroup, SettingRow } from "./group";
import { BackdropPicker, usePrefs } from "./prefs-settings";
import { SnowSwitch } from "./snow-switch";
import { PaletteSettings } from "./palette-settings";
import { ThemePicker } from "./theme-picker";

/** Цвет тянут мышью: в аккаунт уходит последний, когда рука остановилась. */
const ACCENT_PAUSE_MS = 400;

const LOOK_NAMES: Record<Look, () => string> = {
  live: () => t("Живой"),
  minimal: () => t("Минимальный"),
};
const LOOK_NOTES: Record<Look, () => string> = {
  live: () => t("Свет по рамке поля и блики на кнопках"),
  minimal: () => t("Только цвет и форма: без света и бликов"),
};
/** Оформление аккаунта: превью сверху, под ним вид, тема и свой цвет. На всех устройствах. */
export function AppearanceSettings() {
  const { prefs, change } = usePrefs();
  const { look, theme } = prefs;
  // Пока цвет тянут, он живёт здесь, а не в аккаунте: иначе запрос на каждый шаг мыши.
  const [draft, setDraft] = useState<string | null>(null);
  const accent = draft ?? prefs.accent;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function pickAccent(value: string) {
    const next = readableAccent(value);
    setDraft(next);
    previewAccent(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void change({ accent: next }).then(() => setDraft(null));
    }, ACCENT_PAUSE_MS);
  }
  /** Тема или «Цвет темы» отменяют цвет, который ещё не ушёл в аккаунт. */
  function themeColor(patch: { theme?: Theme }) {
    clearTimeout(timer.current);
    setDraft(null);
    applyNow({ ...patch, accent: null });
    void change({ ...patch, accent: null });
  }
  const themeAccent = findTheme(theme).accent;

  return (
    <div className="flex flex-col gap-6">
      <Preview />

      <SettingGroup>
        <SettingRow title={t("Вид")} note={LOOK_NOTES[look]()}>
          <Segments
            label={t("Вид")}
            options={LOOKS.map((key) => ({ key, label: LOOK_NAMES[key]() }))}
            value={look}
            onChange={(next) => {
              applyNow({ look: next });
              void change({ look: next });
            }}
          />
        </SettingRow>
        <BackdropPicker />
        <SnowSwitch theme={theme} />
      </SettingGroup>

      <SettingGroup title={t("Тема")}>
        <div className="row-line p-3">
          <ThemePicker
            theme={theme}
            own={Boolean(accent)}
            className="grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]"
            onPick={(next) => themeColor({ theme: next })}
            // Свой цвет остаётся: светлая тема сама его затемнит.
            onMode={(next) => {
              applyNow({ theme: next });
              void change({ theme: next });
            }}
          />
        </div>
        <SettingRow
          title={t("Свой цвет")}
          note={t("Кнопки, галочки и выделение. Фон остаётся от темы")}
        >
          <div className="flex items-center gap-2">
            {accent && (
              <button type="button" onClick={() => themeColor({})} className="btn btn-sm">
                {t("Цвет темы")}
              </button>
            )}
            <label className="relative grid size-11 cursor-pointer place-items-center rounded-full bg-foreground/6 hover:bg-foreground/10">
              <span
                aria-hidden
                className={`size-7 rounded-full bg-primary ${accent ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
              />
              <input
                type="color"
                aria-label={t("Свой цвет")}
                value={accent ?? themeAccent}
                onChange={(event) => pickAccent(event.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </SettingRow>
      </SettingGroup>

      <PaletteSettings />
    </div>
  );
}

/**
 * Маленький экран из тех же классов, что и приложение: меняется вместе со всем экраном,
 * поэтому видно сразу, как будет выглядеть. Поле настоящее: в него можно нажать.
 */
function Preview() {
  return (
    <div className="overflow-hidden rounded-card bg-background ring-1 ring-foreground/8">
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div aria-hidden className="flex flex-col gap-1 bg-rail p-2 text-sm">
          <span className="rounded-lg bg-primary/15 px-2.5 py-1.5 font-semibold text-primary">
            {t("Сегодня")}
          </span>
          <span className="px-2.5 py-1.5 text-muted">{t("Входящие")}</span>
          <span className="px-2.5 py-1.5 text-muted">{t("Все")}</span>
        </div>
        <div className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
          <div aria-hidden className="group-card">
            <PreviewRow title={t("Отчёт за неделю")} points={10} />
            <PreviewRow title={t("Оплатить интернет")} points={5} late />
            <PreviewRow title={t("Позвонить маме")} points={5} done />
          </div>
          <input
            aria-label={t("Добавить задачу")}
            placeholder={t("Добавить задачу")}
            className="field text-sm"
          />
          <div aria-hidden className="flex items-center gap-2">
            <span className="btn btn-primary btn-sm">{t("Начать")}</span>
            <span className="btn btn-sm">{t("Отмена")}</span>
            <span className="ml-auto h-2 w-16 overflow-hidden rounded-full bg-foreground/8 sm:w-24">
              <span className="goal-bar block h-full w-3/5 rounded-full" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewRow({
  title,
  points,
  done = false,
  late = false,
}: {
  title: string;
  points: 5 | 10;
  done?: boolean;
  late?: boolean;
}) {
  const tone = points === 10 ? "text-pts-medium" : "text-pts-easy";
  return (
    <div className="row-line flex items-center gap-3 px-3 py-2 text-sm">
      <Check done={done} round small tone={PRIORITY_CHECK[late ? 2 : 3]} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          <span data-done={done} className="strike">
            {title}
          </span>
        </span>
        {!done && (
          <span className={`block text-xs ${late ? "text-late" : "text-today"}`}>
            {late ? t("Вчера") : t("Сегодня")}
          </span>
        )}
      </span>
      <PointsMark points={points} tone={tone} done={done} small />
    </div>
  );
}
