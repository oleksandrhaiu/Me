import { InlineScript } from "@/components/inline-script";
import { Logo } from "./logo";

/** Срабатывает до первой отрисовки: второй раз за вкладку заставку не показываем. */
const ONCE =
  'try{sessionStorage.splash?document.documentElement.dataset.splash="off":sessionStorage.splash=1}catch{}';

/**
 * Заставка при открытии, «вдох»: точка света раскрывается кольцами глории, собирается обратно в
 * букву «o», и из-за неё выходит остальное слово. Страница грузится под ней, нажатия проходят
 * насквозь. Движение целиком в CSS, поэтому начинается до скриптов.
 */
export function Splash() {
  return (
    <>
      <InlineScript html={ONCE} />
      <div aria-hidden className="splash">
        <Logo id="splash" className="">
          <span className="splash-scene">
            <span className="splash-glow" />
            <span className="splash-wave splash-wave-far" />
            <span className="splash-wave" />
            <span className="splash-ring" />
            <span className="splash-mark" />
            <span className="splash-hole" />
          </span>
        </Logo>
      </div>
    </>
  );
}
