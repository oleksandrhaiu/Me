import type { CSSProperties, ReactNode } from "react";
import { Glory } from "./glory";

export const APP_NAME = "Gloria";

/** Где в названии стоит знак: вместо «o». */
const MARK_AT = APP_NAME.indexOf("o");

/** Название, в котором «o» — глория. Размер задаёт размер шрифта. */
export function Logo({
  id = "logo",
  children,
  className = "text-4xl",
}: {
  id?: string;
  /** Поверх знака: заставка ставит сюда свою сцену. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span role="img" aria-label={APP_NAME} className={`wordmark ${className}`}>
      {[...APP_NAME].map((letter, index) =>
        index === MARK_AT ? (
          <span key={index} aria-hidden className="wordmark-o">
            <Glory id={id} />
            {children}
          </span>
        ) : (
          <span
            key={index}
            aria-hidden
            // Заставка выводит буквы из-за знака: ближние раньше, каждая со своей стороны.
            style={
              {
                "--letter": Math.abs(index - MARK_AT) - 1,
                "--from": index < MARK_AT ? "0.5em" : "-0.5em",
              } as CSSProperties
            }
          >
            {letter}
          </span>
        ),
      )}
    </span>
  );
}
