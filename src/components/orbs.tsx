import { InlineScript } from "@/components/inline-script";

/** Сферы света, которые медленно плывут за всеми экранами. На телефоне ниже заголовков: свет за
 * текстом выглядел как размытие. */
const ORBS = [
  "-top-40 -right-32 max-md:top-[28vh] animate-[orb-warm_38s_ease-in-out_infinite] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--orb-1)_15%,transparent),color-mix(in_oklab,var(--orb-1)_5.5%,transparent)_55%,transparent)]",
  "-bottom-48 -left-40 animate-[orb-violet_44s_ease-in-out_infinite] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--orb-2)_26%,transparent),color-mix(in_oklab,var(--orb-2)_9.5%,transparent)_55%,transparent)]",
  "top-0 left-1/3 max-md:top-[45vh] animate-[orb-blue_32s_ease-in-out_infinite] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--orb-3)_20%,transparent),color-mix(in_oklab,var(--orb-3)_7%,transparent)_55%,transparent)]",
];

/** Фон выбирают на устройстве: live — сферы как есть, calm — тише и медленнее, off — без них. */
export const BACKDROPS = ["live", "calm", "off"] as const;
export type Backdrop = (typeof BACKDROPS)[number];
export const BACKDROP_KEY = "me:backdrop";
export const DEFAULT_BACKDROP: Backdrop = "calm";

// Ставит выбор на <html> до React, чтобы фон не мигал при открытии.
const READ = `try{document.documentElement.dataset.backdrop=localStorage.getItem("${BACKDROP_KEY}")||"${DEFAULT_BACKDROP}"}catch{}`;

export function Orbs() {
  return (
    <>
      <InlineScript html={READ} />
      <span aria-hidden className="texture" />
      {ORBS.map((look) => (
        <span key={look} aria-hidden className={`orb ${look}`} />
      ))}
    </>
  );
}
