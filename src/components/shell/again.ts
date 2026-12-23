/** Нажали на раздел, который уже открыт. Меню стоит вне TodayProvider, поэтому событием. */
const AGAIN = "me:section-again";

/** Прокручено — наверх. Уже наверху — раздел сам решает, что вернуть (у задач — «Сегодня»). */
export function pressAgain(href: string) {
  if (window.scrollY > 4) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  } else window.dispatchEvent(new CustomEvent(AGAIN, { detail: href }));
}

export function onPressAgain(listener: (href: string) => void) {
  const hear = (event: Event) => listener((event as CustomEvent<string>).detail);
  window.addEventListener(AGAIN, hear);
  return () => window.removeEventListener(AGAIN, hear);
}
