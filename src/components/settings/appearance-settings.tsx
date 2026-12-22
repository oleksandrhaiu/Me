"use client";

import { useEffect, useRef, useState } from "react";
import { applyNow, previewAccent } from "@/components/appearance";
import { Segments } from "@/components/segments";
import { t } from "@/lib/i18n";
import {
  findTheme,
  type Look,
  LOOKS,
  readableAccent,
  type Theme,
  THEMES,
  themeVars,
} from "@/lib/rules/appearance";
import { SettingGroup, SettingRow } from "./group";
import { BackdropPicker, usePrefs } from "./prefs-settings";
import { SnowSwitch } from "./snow-switch";
import { THEME_NAMES } from "./theme-names";

/** Цвет тянут мышью: в аккаунт уходит последний, когда рука остановилась. */
const ACCENT_PAUSE_MS = 400;

const LOOK_NAMES: Record<Look, () => string> = {
  live: () => t("Живой"),
  minimal: () => t("Минимальный"),
};
const LOOK_NOTES: Record<Look, () => string> = {
  live: () => t("Сферы на фоне, свет по рамке поля, магма и блики на кнопках"),
  minimal: () => t("Только цвет и форма: без фона, света, магмы и бликов"),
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
        {look === "live" && <BackdropPicker />}
        <SnowSwitch live={look === "live"} />
      </SettingGroup>

      <SettingGroup title={t("Тема")}>
        <div role="radiogroup" aria-label={t("Тема")} className="row-line p-3">
          {[
            THEMES.filter((item) => !("game" in item)),
            THEMES.filter((item) => "game" in item),
          ].map((themes, games) => (
            <div key={games}>
              {games === 1 && <p className="pt-4 pb-2 text-sm text-muted">{t("По мотивам игр")}</p>}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">
                {themes.map((item) => (
                  <ThemeCard
                    key={item.key}
                    theme={item.key}
                    on={theme === item.key && !accent}
                    onPick={() => themeColor({ theme: item.key })}
                  />
                ))}
              </div>
            </div>
          ))}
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
            <label className="relative grid size-11 cursor-pointer place-items-center rounded-full bg-white/6 hover:bg-white/10">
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
    </div>
  );
}

/** Тема на своей карточке: её фон, сферы, скругления и акцент. Переменные те же, что у экрана. */
function ThemeCard({ theme, on, onPick }: { theme: Theme; on: boolean; onPick: () => void }) {
  const spec = findTheme(theme);
  const [warm, main, cool] = spec.orbs ?? ["#fb923c", spec.accent, "#635bf0"];
  const orb = (color: string, place: string, part: number) =>
    `radial-gradient(circle at ${place}, color-mix(in oklab, ${color} ${part}%, transparent), transparent 62%)`;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className="group/theme flex flex-col gap-1.5 text-left"
    >
      <span
        aria-hidden
        style={{
          ...themeVars(spec),
          backgroundColor: spec.background,
          backgroundImage: [
            orb(warm, "100% 0%", 34),
            orb(main, "0% 100%", 42),
            orb(cool, "55% 0%", 22),
          ].join(),
        }}
        className={`flex h-18 w-full flex-col justify-end gap-1.5 rounded-xl p-2.5 transition-shadow ${
          on ? "ring-2 ring-foreground" : "ring-1 ring-white/12 group-hover/theme:ring-white/30"
        }`}
      >
        <span className="flex items-center gap-1.5 rounded-[min(var(--radius-control),0.5rem)] bg-white/8 p-1.5">
          <span className="size-2.5 rounded-full border-[1.5px] border-primary" />
          <span className="h-1 w-10 rounded-full bg-white/45" />
          <span className="ml-auto h-3 w-6 rounded-[min(var(--radius-control),0.375rem)] bg-primary" />
        </span>
      </span>
      <span className="px-0.5">
        <span className={`block text-sm font-semibold ${on ? "" : "text-muted"}`}>
          {THEME_NAMES[theme]()}
        </span>
        {spec.game && <span className="block truncate text-xs text-muted/80">{spec.game}</span>}
      </span>
    </button>
  );
}

/**
 * Маленький экран из тех же классов, что и приложение: меняется вместе со всем экраном,
 * поэтому видно сразу, как будет выглядеть. Поле настоящее: в него можно нажать.
 */
function Preview() {
  return (
    <div className="overflow-hidden rounded-card bg-background ring-1 ring-white/8">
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
            <span className="ml-auto h-2 w-16 overflow-hidden rounded-full bg-white/8 sm:w-24">
              <span className="magma-bar block h-full w-3/5 rounded-full" />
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
}: {
  title: string;
  points: number;
  done?: boolean;
}) {
  return (
    <div className="row-line flex items-center gap-3 px-3 py-2.5 text-sm">
      <span
        className={`grid size-4.5 shrink-0 place-items-center rounded-full border-2 border-primary ${done ? "bg-primary" : ""}`}
      />
      <span className="min-w-0 flex-1 truncate">
        <span data-done={done} className="strike">
          {title}
        </span>
      </span>
      <span className="grid size-5 place-items-center rounded-full bg-primary/20 text-[0.65rem] font-bold text-primary">
        {points}
      </span>
    </div>
  );
}
