import { isOlder } from "@/lib/rules/desktop";

/** Связь с приложением для Mac и Windows (src-tauri). В браузере ничего не делает. */

interface Shell {
  core: { invoke: (command: string, args: object) => Promise<unknown> };
}

const shell = () => (globalThis as { __TAURI__?: Shell }).__TAURI__;

export const inDesktopApp = () => shell() !== undefined;

/** Номер версии. null — приложение старое и номер не сообщает (до 0.3.2) или это не приложение. */
export async function desktopVersion(): Promise<string | null> {
  const version = await shell()
    ?.core.invoke("version", {})
    .catch(() => null);
  return typeof version === "string" ? version : null;
}

function call(command: string, args: object) {
  shell()
    ?.core.invoke(command, args)
    .catch((error) => console.error("Приложение не ответило", error));
}

/** Системное уведомление. Если окно перед глазами, хватает плашки внутри. */
export function notifyDesktop(title: string, body?: string) {
  if (!document.hasFocus()) call("notify", { title, body: body ?? null });
}

/** Таймер в строке меню или на панели задач. null его убирает. */
export function setDesktopTimer(timer: { seconds: number; down: boolean } | null) {
  call("set_timer", { seconds: timer && Math.round(timer.seconds), down: timer?.down ?? true });
}

export interface DesktopMenuItem {
  /** «-» — черта. open, reload и quit приложение обрабатывает само. */
  id: string;
  label: string;
  enabled?: boolean;
}

/** Меню значка в строке меню. Старые приложения (до 0.4.0) его не знают, там ничего не меняется. */
export function setDesktopMenu(items: DesktopMenuItem[]) {
  shell()
    ?.core.invoke("set_menu", { items })
    .catch(() => undefined);
}

/**
 * Полоса сверху окна — цвета фона темы. Приложения до 0.5.1 команду не знают, а 0.5.1 на Windows
 * оставляет подпись и кнопки окна белыми: светлую полосу ему не даём.
 */
export async function setDesktopColor(color: string, light: boolean) {
  if (light && navigator.userAgent.includes("Windows")) {
    const version = await desktopVersion();
    if (version === null || isOlder(version, "0.5.2")) return;
  }
  shell()
    ?.core.invoke("set_color", { color })
    .catch(() => undefined);
}

/** Иконка в Dock или на панели задач, картинка PNG. null — обычная. Приложение помнит её само. */
export function setDesktopIcon(png: Uint8Array | null) {
  call("set_icon", { png: png && [...png] });
}

/** Нажатие на пункт меню значка. Возвращает отписку. Имя события прежнее: его шлют уже установленные приложения. */
export function onDesktopMenu(listener: (id: string) => void): () => void {
  const handle = (event: Event) => listener(String((event as CustomEvent).detail));
  window.addEventListener("kunzite-menu", handle);
  return () => window.removeEventListener("kunzite-menu", handle);
}
