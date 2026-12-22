/** Снег выбирают на устройстве. Пока не выбирали, он идёт, но не в минимальном виде. */
const KEY = "me:snow";

export function snowOn(live: boolean): boolean {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === null ? live : saved !== "off";
  } catch {
    return live;
  }
}

export function setSnow(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  window.dispatchEvent(new Event(KEY));
}

export function onSnow(change: () => void) {
  window.addEventListener(KEY, change);
  return () => window.removeEventListener(KEY, change);
}
