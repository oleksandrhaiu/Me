import { CrystalK } from "./crystal-k";

export const APP_NAME = "Kunzite";

/** Название, в котором первая буква — знак. Размер задаёт размер шрифта. */
export function Logo({
  id = "logo",
  simple,
  mark,
  className = "text-4xl",
}: {
  id?: string;
  simple?: boolean;
  /** Вместо готового знака, например собранный по частям. */
  mark?: React.ReactNode;
  className?: string;
}) {
  return (
    <span role="img" aria-label={APP_NAME} className={`wordmark ${className}`}>
      {mark ?? <CrystalK id={id} simple={simple} className="wordmark-k" />}
      {[...APP_NAME.slice(1)].map((letter, index) => (
        <span key={index} aria-hidden style={{ "--letter": index } as React.CSSProperties}>
          {letter}
        </span>
      ))}
    </span>
  );
}
