import { DEFAULT_THEME, themeCss, THEMES } from "@/lib/rules/appearance";

const CSS = THEMES.filter(({ key }) => key !== DEFAULT_THEME)
  .map(themeCss)
  .join("");

/** Цвета всех тем, собранные из одного списка (rules/appearance.ts). Стоит в корне страницы. */
export function ThemeStyle() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}
