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
import { DesktopIconSettings } from "./desktop-icon-settings";
import { IconGuide } from "./icon-guide";
import { SnowSwitch } from "./snow-switch";
import { PaletteSettings } from "./palette-settings";
import { ThemePicker } from "./theme-picker";
import { hasPoints } from "@/lib/rules/prefs";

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
      <Preview points={hasPoints(prefs.pointsMode)} />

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
            <label className="relative grid size-11 cursor-pointer place-items-center rounded-full bg-foreground/6 transition-colors hover:bg-foreground/10">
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

      <IconGuide theme={theme} accent={prefs.accent} />
      <DesktopIconSettings theme={theme} accent={prefs.accent} />

      <PaletteSettings />
    </div>
  );
}

/**
 * Маленький экран из тех же классов, что и приложение: меняется вместе со всем экраном. Стоит сверху
 * и при прокрутке: тему и цвета выбирают ниже, а результат видно сразу. Поэтому он низкий.
 */
function Preview({ points }: { points: boolean }) {
  return (
    <div className="sticky top-(--top) z-20 -mx-1 -mt-3 bg-background px-1 pt-3 pb-3 before:absolute before:inset-x-0 before:bottom-full before:h-(--top) before:bg-background md:-top-8">
      <div className="overflow-hidden rounded-card shadow-lg shadow-shade/20 ring-1 ring-foreground/10">
        <div className="grid sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div aria-hidden className="flex flex-col gap-1 bg-rail p-2 text-sm max-sm:hidden">
            <span className="rounded-lg bg-primary/15 px-2.5 py-1.5 font-semibold text-primary">
              {t("Сегодня")}
            </span>
            <span className="px-2.5 py-1.5 text-muted">{t("Входящие")}</span>
            <span className="px-2.5 py-1.5 text-muted">{t("Все")}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-2 p-2 sm:p-3">
            <div aria-hidden className="group-card">
              <PreviewRow title={t("Отчёт за неделю")} points={points ? 10 : null} />
              <PreviewRow title={t("Оплатить интернет")} points={points ? 5 : null} late />
              <PreviewRow title={t("Позвонить маме")} points={points ? 5 : null} done />
            </div>
            <div className="flex items-center gap-2">
              <input
                aria-label={t("Добавить задачу")}
                placeholder={t("Добавить задачу")}
                className="field min-w-0 flex-1 text-sm"
              />
              <span aria-hidden className="btn btn-primary btn-sm shrink-0">
                {t("Начать")}
              </span>
            </div>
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
  /** null — режим без очков. */
  points: 5 | 10 | null;
  done?: boolean;
  late?: boolean;
}) {
  return (
    <div className="row-line flex min-h-9 items-center gap-3 px-3 py-1 text-sm">
      <Check done={done} round small tone={PRIORITY_CHECK[late ? 2 : 3]} />
      <span className="min-w-0 flex-1 truncate">
        <span data-done={done} className="strike">
          {title}
        </span>
      </span>
      {!done && (
        <span className={`shrink-0 text-xs ${late ? "text-late" : "text-today"}`}>
          {late ? t("Вчера") : t("Сегодня")}
        </span>
      )}
      {points && (
        <PointsMark
          points={points}
          tone={points === 10 ? "text-pts-medium" : "text-pts-easy"}
          done={done}
          small
        />
      )}
    </div>
  );
}
