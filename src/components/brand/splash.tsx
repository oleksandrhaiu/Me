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
      <script dangerouslySetInnerHTML={{ __html: ONCE }} />
      <div aria-hidden className="splash">
        <span className="splash-mark">
          <span className="splash-flash" />
          <Logo id="splash" className="text-[clamp(4rem,14vw,8rem)]" />
        </span>
      </div>
    </>
  );
}
