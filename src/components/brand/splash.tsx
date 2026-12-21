import { InlineScript } from "@/components/inline-script";
import { CrystalK } from "./crystal-k";
import { Logo } from "./logo";

/** Срабатывает до первой отрисовки: второй раз за вкладку заставку не показываем. */
const ONCE =
  'try{sessionStorage.splash?document.documentElement.dataset.splash="off":sessionStorage.splash=1}catch{}';

/**
 * Заставка при открытии: кристаллы собираются в K, за ними появляется название. Страница грузится
 * под ней, нажатия проходят насквозь. Движение целиком в CSS, поэтому начинается до скриптов.
 */
export function Splash() {
  return (
    <>
      <InlineScript html={ONCE} />
      <div aria-hidden className="splash">
        <span className="splash-mark">
          <span className="splash-flash" />
          <Logo
            className="text-[clamp(4rem,14vw,8rem)]"
            mark={
              <span className="wordmark-k">
                {(["leg", "arm", "stem"] as const).map((name) => (
                  <CrystalK
                    key={name}
                    id={`splash-${name}`}
                    only={name}
                    className={`splash-crystal splash-crystal-${name}`}
                  />
                ))}
              </span>
            }
          />
        </span>
      </div>
    </>
  );
}
