"use client";

import { useEffect } from "react";
import { useToday } from "@/components/today/today-provider";
import { type Appearance, DEFAULT_LOOK, DEFAULT_THEME } from "@/lib/rules/appearance";

/**
 * Как выглядит приложение: вид (живой или минимальный), тема и свой цвет акцента. Хранит их
 * аккаунт (settings, rules/appearance.ts), а устройство помнит последний выбор в localStorage:
 * скрипт ставит его на <html> до React, чтобы ничего не мигало, в том числе на входе.
 * Темы — в globals.css (html[data-theme]), минимальный вид — там же (html[data-look]).
 */

// Один и тот же текст и в скриптах до React, и в applyAppearance.
const APPLY = `function(n){var d=document.documentElement,s=localStorage;d.dataset.look=n.look;d.dataset.theme=n.theme;if(n.accent)d.style.setProperty("--color-primary",n.accent);else d.style.removeProperty("--color-primary");try{s.setItem("me:look",n.look);s.setItem("me:theme",n.theme);if(n.accent)s.setItem("me:accent",n.accent);else s.removeItem("me:accent")}catch(e){}}`;

const READ = `try{var s=localStorage;(${APPLY})({look:s.getItem("me:look")||"${DEFAULT_LOOK}",theme:s.getItem("me:theme")||"${DEFAULT_THEME}",accent:s.getItem("me:accent")})}catch{}`;

/** Последний выбор этого устройства. Стоит в корне, до всего содержимого. */
export function AppearanceScript() {
  return <script dangerouslySetInnerHTML={{ __html: READ }} />;
}

/**
 * Выбор аккаунта, пришедший с сервером. Стоит в каркасе приложения: на новом устройстве
 * тема встаёт до первой отрисовки экрана, а не после загрузки React.
 */
export function AccountAppearanceScript({ look, theme, accent }: Appearance) {
  const value = JSON.stringify({ look, theme, accent }).replaceAll("<", "\\u003c");
  return <script dangerouslySetInnerHTML={{ __html: `try{(${APPLY})(${value})}catch{}` }} />;
}

function applyAppearance({ look, theme, accent }: Appearance) {
  const root = document.documentElement;
  root.dataset.look = look;
  root.dataset.theme = theme;
  if (accent) root.style.setProperty("--color-primary", accent);
  else root.style.removeProperty("--color-primary");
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
  return null;
}

/** Пока тянут свой цвет, он виден сразу, а в аккаунт уходит, когда рука остановится. */
export function previewAccent(accent: string) {
  document.documentElement.style.setProperty("--color-primary", accent);
}

export const isMinimal = () => document.documentElement.dataset.look === "minimal";
