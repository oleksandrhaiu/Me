"use client";

import { useActionState, useState } from "react";
import { applyNow } from "@/components/appearance";
import { setBackdrop } from "@/components/orbs";
import { Segments } from "@/components/segments";
import { ThemeCard } from "@/components/settings/theme-card";
import { t } from "@/lib/i18n";
import {
  DEFAULT_LOOK,
  DEFAULT_THEME,
  type Look,
  LOOKS,
  type Theme,
  THEMES,
} from "@/lib/rules/appearance";
import { introduce } from "./actions";

/** На знакомстве хватает первых тем, остальные — в настройках. */
const FIRST_THEMES = THEMES.slice(0, 6);

const LOOK_NAMES: Record<Look, () => string> = {
  minimal: () => t("Спокойно"),
  live: () => t("Живо"),
};
const LOOK_NOTES: Record<Look, () => string> = {
  minimal: () => t("Ровный фон и плоские кнопки"),
  live: () => t("Сферы плывут на фоне, по полям бежит свет, кнопки с бликом"),
};

/** Имя, потом оформление: выбор виден сразу на этом же экране. */
export function WelcomeForm({ name: known }: { name: string }) {
  const [state, action, pending] = useActionState(introduce, null);
  const [step, setStep] = useState<"name" | "look">("name");
  const [name, setName] = useState(known);
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);

  function submit(data: FormData) {
    if (step === "name") {
      applyNow({ look, theme, accent: null });
      setBackdrop(look === "live" ? "live" : "off");
      return setStep("look");
    }
    data.set("name", name);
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
      ) : (
        <>
          <h1 className="section-title">{t("Как всё будет выглядеть?")}</h1>
          <div
            role="radiogroup"
            aria-label={t("Тема")}
            className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2.5"
          >
            {FIRST_THEMES.map(({ key }) => (
              <ThemeCard
                key={key}
                theme={key}
                on={theme === key}
                onPick={() => {
                  setTheme(key);
                  applyNow({ theme: key });
                }}
              />
            ))}
          </div>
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
        {pending ? t("Секунду…") : step === "name" ? t("Дальше") : t("Начать")}
      </button>
    </form>
  );
}
