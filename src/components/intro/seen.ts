/**
 * Знакомство показывают один раз на устройстве: на телефоне и компьютере оно разное, поэтому и
 * отметка своя у каждого. Повторить можно из настроек.
 */
const SEEN = "me:intro";
const CHANGED = "me:intro-changed";

export const introSeen = () => localStorage.getItem(SEEN) !== null;

export function setIntroSeen(seen: boolean) {
  if (seen) localStorage.setItem(SEEN, "1");
  else localStorage.removeItem(SEEN);
  window.dispatchEvent(new Event(CHANGED));
}

export function onIntroChange(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}
