"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Popover, type Point } from "@/components/popover";
import { t } from "@/lib/i18n";

/** Маленькие «⋯» у заголовка: видны под мышью, с клавиатуры и на телефоне. */
export const HEAD_ACTION =
  "grid size-7 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-foreground/8 hover:text-foreground focus-visible:opacity-100 group-hover/head:opacity-100 aria-expanded:opacity-100 pointer-fine:opacity-0 pointer-coarse:size-11";

export function MoreMenu({
  title,
  children,
}: {
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  const [at, setAt] = useState<Point | null>(null);
  const close = () => setAt(null);
  return (
    <>
      <button
        type="button"
        aria-label={t("Действия: {0}", title)}
        title={t("Действия")}
        aria-expanded={at !== null}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setAt({ x: box.left, y: box.bottom + 4 });
        }}
        className={HEAD_ACTION}
      >
        <Icon path={ICONS.more} className="size-4" />
      </button>
      {at && (
        <Popover label={title} at={at} onClose={close}>
          {children(close)}
        </Popover>
      )}
    </>
  );
}

/** Пункт меню, который ведёт на другой экран. */
export function MenuLink({
  href,
  icon,
  onClick,
  children,
}: {
  href: string;
  icon: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-foreground/8 pointer-coarse:min-h-11"
    >
      <Icon path={icon} className="size-4.5 text-muted" />
      {children}
    </Link>
  );
}
