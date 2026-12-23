"use client";

import { followTheme } from "@/components/desktop-icon";
import { iconHref } from "@/lib/rules/app-icon";
import { InlineScript } from "@/components/inline-script";
import { useEffect } from "react";
import { useToday } from "@/components/today/today-provider";
import { setDesktopColor } from "@/lib/desktop";
import { type Colors, DEFAULT_PALETTE, readColors, roleCss, ROLES } from "@/lib/rules/palette";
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
const APPLY = `function(n){var d=document.documentElement,s=localStorage;d.dataset.look=n.look;d.dataset.theme=n.theme;if(n.accent){d.dataset.accent=n.accent;d.style.setProperty("--color-primary",/-light$/.test(n.theme)?"${accentCss("ACCENT", "-light")}".replace("ACCENT",n.accent):n.accent)}else{delete d.dataset.accent;d.style.removeProperty("--color-primary")}var l=/-light$/.test(n.theme),c=n.colors||{};d.dataset.palette=n.palette;d.dataset.colors=JSON.stringify(c);${JSON.stringify(ROLES)}.forEach(function(r){if(/^#[0-9a-f]{6}$/i.test(c[r]))d.style.setProperty("--color-"+r,(l?"${roleCss("ACCENT", "-light")}":"${roleCss("ACCENT", "")}").replace("ACCENT",c[r]));else d.style.removeProperty("--color-"+r)});try{s.setItem("me:palette",n.palette);s.setItem("me:colors",d.dataset.colors);s.setItem("me:look",n.look);s.setItem("me:theme",n.theme);if(n.accent)s.setItem("me:accent",n.accent);else s.removeItem("me:accent")}catch(e){}}`;

const READ = `try{var s=localStorage;(${APPLY})({look:s.getItem("me:look")||"${DEFAULT_LOOK}",theme:s.getItem("me:theme")||"${DEFAULT_THEME}",accent:s.getItem("me:accent"),palette:s.getItem("me:palette")||"${DEFAULT_PALETTE}",colors:JSON.parse(s.getItem("me:colors")||"{}")})}catch{}`;

/** Последний выбор этого устройства. Стоит в корне, до всего содержимого. */
export function AppearanceScript() {
  return <InlineScript html={READ} />;
}

/**
 * Выбор аккаунта, пришедший с сервером. Стоит в каркасе приложения: на новом устройстве
 * тема встаёт до первой отрисовки экрана, а не после загрузки React.
 */
export function AccountAppearanceScript({ look, theme, accent, palette, colors }: Appearance) {
  const value = JSON.stringify({ look, theme, accent, palette, colors }).replaceAll("<", "\\u003c");
  return <InlineScript html={`try{(${APPLY})(${value})}catch{}`} />;
}

/** Свои цвета, которые сейчас стоят на экране. */
function savedColors(): Colors {
  try {
    return readColors(JSON.parse(document.documentElement.dataset.colors ?? "{}"));
  } catch {
    return {};
  }
}

function applyAppearance({ look, theme, accent, palette, colors }: Appearance) {
  const root = document.documentElement;
  const accentNow = root.dataset.accent ?? null;
  const colorsNow = JSON.stringify(readColors(colors));
  if (
    root.dataset.look === look &&
    root.dataset.theme === theme &&
    accentNow === accent &&
    root.dataset.palette === palette &&
    JSON.stringify(savedColors()) === colorsNow
  ) {
    return;
  }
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
  root.dataset.palette = palette;
  root.dataset.colors = colorsNow;
  for (const role of ROLES) {
    const color = colors[role];
    if (color) root.style.setProperty(`--color-${role}`, roleCss(color, theme));
    else root.style.removeProperty(`--color-${role}`);
  }
  try {
    localStorage.setItem("me:palette", palette);
    localStorage.setItem("me:colors", colorsNow);
    localStorage.setItem("me:look", look);
    localStorage.setItem("me:theme", theme);
    if (accent) localStorage.setItem("me:accent", accent);
    else localStorage.removeItem("me:accent");
  } catch {}
}

/** Держит <html> в согласии с аккаунтом: выбор здесь, с другого устройства или откат ошибки. */
export function AppearanceSync() {
  const { look, theme, accent, palette, colors } = useToday().state.prefs;
  useEffect(
    () => applyAppearance({ look, theme, accent, palette, colors }),
    [look, theme, accent, palette, colors],
  );
  useEffect(() => {
    const { background } = findTheme(theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
    void setDesktopColor(background, modeOf(theme) === "light");
  }, [theme]);
  // Safari берёт иконку со страницы в тот миг, когда сайт добавляют на экран «Домой».
  useEffect(() => {
    document
      .querySelector('link[rel="apple-touch-icon"]')
      ?.setAttribute("href", iconHref(theme, accent));
    followTheme(theme, accent);
  }, [theme, accent]);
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
    palette: (patch.palette ?? root.dataset.palette ?? DEFAULT_PALETTE) as Appearance["palette"],
    colors: patch.colors ?? savedColors(),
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
