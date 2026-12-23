import { t } from "@/lib/i18n";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";

/**
 * Прокручиваемая область экрана. Заголовок стоит на месте и в заглушке, и в готовом
 * экране, проявляется только содержимое.
 */
export function Screen({
  title,
  head,
  backdrop,
  animated = true,
  narrow = false,
  children,
}: {
  title: string;
  /** Вместо видимого заголовка: вкладки раздела или null, если экран понятен без него. */
  head?: ReactNode;
  /** Фон во всю ширину экрана, под содержимым. */
  backdrop?: ReactNode;
  animated?: boolean;
  /** Ширина списка дел: экраны из одного списка стоят ровно там же, где «Сегодня». */
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="pane relative p-4 md:h-full md:p-8">
      {backdrop}
      <div className={`relative mx-auto flex flex-col gap-6 ${narrow ? "max-w-3xl" : "max-w-5xl"}`}>
        {head === undefined ? (
          <h1 className="screen-title text-balance">{title}</h1>
        ) : (
          <>
            <h1 className="sr-only">{title}</h1>
            {head}
          </>
        )}
        <div className={`flex flex-col gap-6 ${animated ? "screen-in" : ""}`}>{children}</div>
      </div>
    </div>
  );
}

/** Заголовок экрана, которого нет в меню: рядом стрелка туда, откуда он открыт. */
export function BackHead({ href, to, title }: { href: string; to: string; title: string }) {
  return (
    <div className="-my-1.5 flex items-center gap-1">
      <Link href={href} aria-label={to} title={to} className="icon-btn -ml-3 size-11">
        <Icon path={ICONS.back} className="size-5" />
      </Link>
      <p aria-hidden className="screen-title min-w-0 truncate">
        {title}
      </p>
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
      <div className="relative flex min-w-0 flex-col p-4 [scrollbar-width:thin] md:p-8 lg:h-full lg:flex-1 lg:overflow-y-auto">
        {/* Раздел уже назван в меню: заголовок только для чтения с экрана. */}
        <h1 className="sr-only">{title}</h1>
        <div className="screen-in flex flex-1 flex-col items-center justify-center gap-7 py-8">
          {children}
        </div>
      </div>
      <SidePanel
        label={t("Статистика")}
        className="border-foreground/5 max-lg:flex-1 max-lg:border-t max-md:-mb-[calc(6rem+var(--strip,0px))] lg:w-96"
      >
        <div className="flex flex-col gap-8 p-4 max-md:pb-[calc(7rem+var(--strip,0px))] md:p-6">
          {side}
        </div>
      </SidePanel>
    </div>
  );
}

/**
 * Колонка справа. Прокручивается содержимое, а не она сама, и сверху есть просвет: на верхнем крае
 * зимой лежит снег, прокрутка его бы срезала.
 */
export function SidePanel({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={label}
      className={`snow-cap relative bg-pane [--snow-inset-end:0px] lg:mt-1.5 lg:h-[calc(100%-0.375rem)] lg:shrink-0 lg:rounded-tl-card lg:border-t lg:border-l lg:border-foreground/8 ${className}`}
    >
      <div className="[scrollbar-width:thin] lg:h-full lg:overflow-y-auto lg:rounded-tl-card">
        {children}
      </div>
    </aside>
  );
}
