import type { ReactNode } from "react";
import { PhoneLinks } from "./phone-links";

/**
 * Прокручиваемая область экрана. Заголовок стоит на месте и в заглушке, и в готовом
 * экране, проявляется только содержимое.
 */
export function Screen({
  title,
  action,
  animated = true,
  children,
}: {
  title: string;
  /** Редкое действие в углу, например настройка раздела. */
  action?: ReactNode;
  animated?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="pane p-4 md:h-full md:p-8">
      <div className="relative mx-auto flex max-w-5xl flex-col gap-6">
        <PhoneLinks />
        <div className="flex min-h-8 items-center gap-1 md:justify-between">
          <h1 className="text-2xl font-bold text-balance">{title}</h1>
          {action}
        </div>
        <div className={`flex flex-col gap-6 ${animated ? "screen-in" : ""}`}>{children}</div>
      </div>
    </div>
  );
}

/** Экран из двух частей: слева одно главное действие, справа цифры и история. */
export function SplitScreen({
  title,
  side,
  children,
}: {
  title: string;
  side: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="pane flex flex-col md:h-full lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-col p-4 [scrollbar-width:thin] md:p-8 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <div className="relative">
          <PhoneLinks />
          <h1 className="text-2xl font-bold">{title}</h1>
        </div>
        <div className="screen-in flex flex-1 flex-col items-center justify-center gap-7 py-8">
          {children}
        </div>
      </div>
      <aside
        aria-label="Статистика"
        className="flex flex-col gap-8 border-white/5 bg-pane p-4 [scrollbar-width:thin] max-lg:border-t md:p-6 lg:h-full lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-l"
      >
        {side}
      </aside>
    </div>
  );
}
