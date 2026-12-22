"use client";

import { InlineScript } from "@/components/inline-script";
import { useEffect } from "react";
import { useToday } from "@/components/today/today-provider";
import { setDesktopColor } from "@/lib/desktop";
import {
  accentCss,
  type Appearance,
  DEFAULT_LOOK,
  DEFAULT_THEME,
  findTheme,
  modeOf,
  THEME_COOKIE,
} from "@/lib/rules/appearance";

/**
 * Как выглядит приложение: вид (живой или минимальный), тема и свой цвет акцента. Хранит их
 * аккаунт (settings, rules/appearance.ts), а устройство помнит последний выбор в localStorage:
 * скрипт ставит его на <html> до React, чтобы ничего не мигало, в том числе на входе.
 * Темы собирает theme-style.tsx (html[data-theme]), минимальный вид — в globals.css (html[data-look]).
 */

// Один и тот же текст и в скриптах до React, и в applyAppearance.
const APPLY = `function(n){var d=document.documentElement,s=localStorage;d.dataset.look=n.look;d.dataset.theme=n.theme;if(n.accent){d.dataset.accent=n.accent;d.style.setProperty("--color-primary",/-light$/.test(n.theme)?"${accentCss("ACCENT", "-light")}".replace("ACCENT",n.accent):n.accent)}else{delete d.dataset.accent;d.style.removeProperty("--color-primary")}try{s.setItem("me:look",n.look);s.setItem("me:theme",n.theme);if(n.accent)s.setItem("me:accent",n.accent);else s.removeItem("me:accent")}catch(e){}}`;

const READ = `try{var s=localStorage;(${APPLY})({look:s.getItem("me:look")||"${DEFAULT_LOOK}",theme:s.getItem("me:theme")||"${DEFAULT_THEME}",accent:s.getItem("me:accent")})}catch{}`;

/** Последний выбор этого устройства. Стоит в корне, до всего содержимого. */
export function AppearanceScript() {
  return <InlineScript html={READ} />;
}

/**
 * Выбор аккаунта, пришедший с сервером. Стоит в каркасе приложения: на новом устройстве
 * тема встаёт до первой отрисовки экрана, а не после загрузки React.
 */
export function AccountAppearanceScript({ look, theme, accent }: Appearance) {
  const value = JSON.stringify({ look, theme, accent }).replaceAll("<", "\\u003c");
  return <InlineScript html={`try{(${APPLY})(${value})}catch{}`} />;
}

function applyAppearance({ look, theme, accent }: Appearance) {
  const root = document.documentElement;
  const accentNow = root.dataset.accent ?? null;
  if (root.dataset.look === look && root.dataset.theme === theme && accentNow === accent) return;
  // Без этого каждая кнопка и строка 150 мс перетекает в новый цвет, и экран тормозит.
  root.classList.add("appearance-switch");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("appearance-switch")),
  );
  root.dataset.look = look;
  root.dataset.theme = theme;
  if (accent) {
    root.dataset.accent = accent;
    root.style.setProperty("--color-primary", accentCss(accent, theme));
  } else {
    delete root.dataset.accent;
    root.style.removeProperty("--color-primary");
  }
  try {
    localStorage.setItem("me:look", look);
    localStorage.setItem("me:theme", theme);
    if (accent) localStorage.setItem("me:accent", accent);
    else localStorage.removeItem("me:accent");
  } catch {}
}

/** Держит <html> в согласии с аккаунтом: выбор здесь, с другого устройства или откат ошибки. */
export function AppearanceSync() {
  const { look, theme, accent } = useToday().state.prefs;
  useEffect(() => applyAppearance({ look, theme, accent }), [look, theme, accent]);
  useEffect(() => {
    const { background } = findTheme(theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
    void setDesktopColor(background, modeOf(theme) === "light");
  }, [theme]);
  return null;
}

/**
 * Применяет выбор сразу, в том же кадре, что и нажатие: не ждёт, пока React перерисует
 * всё приложение. Аккаунт догоняет следом.
 */
export function applyNow(patch: Partial<Appearance>) {
  const root = document.documentElement;
  applyAppearance({
    look: (patch.look ?? root.dataset.look ?? DEFAULT_LOOK) as Appearance["look"],
    theme: (patch.theme ?? root.dataset.theme ?? DEFAULT_THEME) as Appearance["theme"],
    accent: patch.accent !== undefined ? patch.accent : (root.dataset.accent ?? null),
  });
}

/** Пока тянут свой цвет, он виден сразу, а в аккаунт уходит, когда рука остановится. */
export function previewAccent(accent: string) {
  const root = document.documentElement;
  root.classList.add("appearance-switch");
  root.dataset.accent = accent;
  root.style.setProperty("--color-primary", accentCss(accent, root.dataset.theme ?? DEFAULT_THEME));
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("appearance-switch")),
  );
}

export const isMinimal = () => document.documentElement.dataset.look === "minimal";
