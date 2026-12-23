"use client";

import { useActionState, useState } from "react";
import { applyNow } from "@/components/appearance";
import { setBackdrop } from "@/components/orbs";
import { Segments } from "@/components/segments";
import { ModeCards } from "@/components/settings/mode-cards";
import { ThemePicker } from "@/components/settings/theme-picker";
import { t } from "@/lib/i18n";
import { DEFAULT_LOOK, DEFAULT_THEME, type Look, LOOKS, type Theme } from "@/lib/rules/appearance";
import type { PointsMode } from "@/lib/rules/prefs";
import { introduce } from "./actions";

/** На знакомстве хватает первых тем, остальные — в настройках. */
const FIRST_THEMES = 6;

const LOOK_NAMES: Record<Look, () => string> = {
  minimal: () => t("Спокойно"),
  live: () => t("Живо"),
};
const LOOK_NOTES: Record<Look, () => string> = {
  minimal: () => t("Ровный фон и плоские кнопки"),
  live: () => t("Сферы плывут на фоне, по полям бежит свет, кнопки с бликом"),
};

/** Имя, потом оформление (выбор виден сразу на этом же экране) и нужны ли очки с играми. */
export function WelcomeForm({ name: known }: { name: string }) {
  const [state, action, pending] = useActionState(introduce, null);
  const [step, setStep] = useState<"name" | "look" | "mode">("name");
  const [name, setName] = useState(known);
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);

  // Очки включает сам человек: без выбора их нет.
  const [mode, setMode] = useState<PointsMode>("tasks");

  function submit(data: FormData) {
    if (step === "name") {
      applyNow({ look, theme, accent: null });
      setBackdrop(look === "live" ? "live" : "off");
      return setStep("look");
    }
    if (step === "look") return setStep("mode");
    data.set("name", name);
    data.set("mode", mode);
    data.set("look", look);
    data.set("theme", theme);
    data.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    action(data);
  }

  return (
    <form action={submit} className="flex flex-col gap-4">
      {step === "name" ? (
        <>
          <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
            {t("Как тебя зовут?")}
            <input
              className="field text-base"
              name="name"
              autoComplete="given-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              autoFocus
              required
            />
          </label>
          <p className="text-sm text-muted">
            {t("Имя видят другие. Задачи, сон и очки — только ты, пока не решишь показать.")}
          </p>
        </>
      ) : step === "mode" ? (
        <>
          <h1 className="section-title">{t("Нужны очки и игры?")}</h1>
          <ModeCards value={mode} onChange={setMode} />
          <p className="text-sm text-muted">{t("Поменять можно в настройках.")}</p>
        </>
      ) : (
        <>
          <h1 className="section-title">{t("Как всё будет выглядеть?")}</h1>
          <ThemePicker
            theme={theme}
            limit={FIRST_THEMES}
            className="grid-cols-[repeat(3,minmax(0,1fr))]"
            onPick={(next) => {
              setTheme(next);
              applyNow({ theme: next });
            }}
          />
          <Segments
            label={t("Вид")}
            options={LOOKS.toReversed().map((key) => ({ key, label: LOOK_NAMES[key]() }))}
            value={look}
            onChange={(next) => {
              setLook(next);
              applyNow({ look: next });
              setBackdrop(next === "live" ? "live" : "off");
            }}
          />
          <p className="text-sm text-muted">
            {LOOK_NOTES[look]()}. {t("Поменять можно в настройках, там есть и другие темы.")}
          </p>
        </>
      )}
      {state && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? t("Секунду…") : step === "mode" ? t("Начать") : t("Дальше")}
      </button>
    </form>
  );
}
