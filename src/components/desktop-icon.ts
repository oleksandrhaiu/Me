import { inDesktopApp, setDesktopIcon } from "@/lib/desktop";
import { DESKTOP_ICON_SIDE, type DesktopIcon, desktopIconSvg } from "@/lib/rules/app-icon";
import { DEFAULT_THEME, isTheme, type Theme } from "@/lib/rules/appearance";

/** Выбор живёт на этом компьютере: рисует иконку сайт, а помнит и ставит при запуске приложение. */
const KEY = "me:desktop-icon";
const CHANGED = "me:desktop-icon-changed";

export function savedIcon(): DesktopIcon {
  const saved = localStorage.getItem(KEY);
  return saved === "theme" || isTheme(saved) ? saved : DEFAULT_THEME;
}

export function onIconChange(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

export const onWindows = () => navigator.userAgent.includes("Windows");

export const iconUrl = (theme: Theme, accent: string | null) =>
  `data:image/svg+xml;base64,${btoa(desktopIconSvg(theme, accent, onWindows()))}`;

async function draw(theme: Theme, accent: string | null): Promise<Uint8Array> {
  const image = new Image();
  image.src = iconUrl(theme, accent);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = DESKTOP_ICON_SIDE;
  canvas.getContext("2d")!.drawImage(image, 0, 0, DESKTOP_ICON_SIDE, DESKTOP_ICON_SIDE);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("Иконка не нарисовалась");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Последняя просьба: пока рисовали прошлую, могли выбрать другую. */
let last = 0;

async function show(theme: Theme, accent: string | null) {
  const turn = ++last;
  const plain = theme === DEFAULT_THEME && !accent;
  try {
    const png = plain ? null : await draw(theme, accent);
    if (turn === last) setDesktopIcon(png);
  } catch (error) {
    console.error(error);
  }
}

export function pickIcon(icon: DesktopIcon, theme: Theme, accent: string | null) {
  localStorage.setItem(KEY, icon);
  window.dispatchEvent(new Event(CHANGED));
  void (icon === "theme" ? show(theme, accent) : show(icon, null));
}

/** Тема сменилась: иконка идёт за ней, если так выбрано. */
export function followTheme(theme: Theme, accent: string | null) {
  if (inDesktopApp() && savedIcon() === "theme") void show(theme, accent);
}
