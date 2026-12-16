import type { ReactNode } from "react";
import { PhoneLinks } from "./phone-links";

/**
 * Прокручиваемая область экрана. Заголовок стоит на месте и в заглушке, и в готовом
 * экране, проявляется только содержимое.
 */
export function Screen({
  title,
  animated = true,
  children,
}: {
  title: string;
  animated?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="pane p-4 md:h-full md:p-8">
      <div className="relative mx-auto flex max-w-5xl flex-col gap-6">
        <PhoneLinks />
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        <div className={`flex flex-col gap-6 ${animated ? "screen-in" : ""}`}>{children}</div>
      </div>
    </div>
  );
}
