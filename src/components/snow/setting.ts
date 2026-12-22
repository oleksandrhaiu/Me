/** Снег выбирают на устройстве. Пока не выбирали, он идёт. */
const KEY = "me:snow";

export function snowOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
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
