import { InlineScript } from "@/components/inline-script";

/** Сферы света, которые медленно плывут за всеми экранами. На телефоне ниже заголовков: свет за
 * текстом выглядел как размытие. */
const ORBS = [
  "-top-40 -right-32 max-md:top-[28vh] animate-[orb-warm_38s_ease-in-out_infinite] bg-[radial-gradient(closest-side,rgb(251_146_60/0.15),rgb(251_146_60/0.055)_55%,transparent)]",
  "-bottom-48 -left-40 animate-[orb-violet_44s_ease-in-out_infinite] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-primary)_26%,transparent),color-mix(in_oklab,var(--color-primary)_9.5%,transparent)_55%,transparent)]",
  "top-0 left-1/3 max-md:top-[45vh] animate-[orb-blue_32s_ease-in-out_infinite] bg-[radial-gradient(closest-side,rgb(99_91_240/0.2),rgb(99_91_240/0.07)_55%,transparent)]",
];

/** Фон выбирают на устройстве: live — сферы как есть, calm — тише и медленнее, off — без них. */
export const BACKDROPS = ["live", "calm", "off"] as const;
export type Backdrop = (typeof BACKDROPS)[number];
export const BACKDROP_KEY = "me:backdrop";
export const DEFAULT_BACKDROP: Backdrop = "off";

// Ставит выбор на <html> до React, чтобы фон не мигал при открытии.
const READ = `try{document.documentElement.dataset.backdrop=localStorage.getItem("${BACKDROP_KEY}")||"${DEFAULT_BACKDROP}"}catch{}`;

/** Ставит фон сразу и запоминает на устройстве. */
export function setBackdrop(next: Backdrop) {
  document.documentElement.dataset.backdrop = next;
  try {
    localStorage.setItem(BACKDROP_KEY, next);
  } catch {}
  window.dispatchEvent(new Event(BACKDROP_KEY));
}

export function Orbs() {
  return (
    <>
      <InlineScript html={READ} />
      {ORBS.map((look) => (
        <span key={look} aria-hidden className={`orb ${look}`} />
      ))}
      <span aria-hidden className="fog" />
    </>
  );
}
