/** Связь с приложением для Mac и Windows (src-tauri). В браузере ничего не делает. */

interface Shell {
  core: { invoke: (command: string, args: object) => Promise<unknown> };
}

const shell = () => (globalThis as { __TAURI__?: Shell }).__TAURI__;

export const inDesktopApp = () => shell() !== undefined;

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
