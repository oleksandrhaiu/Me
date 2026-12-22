import { DEFAULT_SNOW, readSnowLevel, type SnowLevel } from "@/lib/rules/snow";

/** Снег выбирают на устройстве. Пока не выбирали, он идёт, но не в минимальном виде. */
const KEY = "me:snow";

export function snowLevel(live: boolean): SnowLevel {
  try {
    return readSnowLevel(localStorage.getItem(KEY), live);
  } catch {
    return live ? DEFAULT_SNOW : "off";
  }
}

export function setSnow(level: SnowLevel) {
  try {
    localStorage.setItem(KEY, level);
  } catch {}
  window.dispatchEvent(new Event(KEY));
}

export function onSnow(change: () => void) {
  window.addEventListener(KEY, change);
  return () => window.removeEventListener(KEY, change);
}
