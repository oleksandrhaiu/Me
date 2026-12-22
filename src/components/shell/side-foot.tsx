"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, ICONS } from "@/components/icon";
import { stateLink } from "@/components/state-choices";
import { useDrag } from "@/components/today/drag";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";

/**
 * Редкое — внизу под списками: корзина и под ней «Состояние». Строки такие же, как у вкладок выше:
 * значки и слова стоят на одних осях. На корзину можно бросить дело.
 */
export function SideFoot() {
  const { state } = useToday();
  const path = usePathname();
  const { dragged, target } = useDrag();
  const { usual, icon, label } = stateLink(state);
  const over = dragged?.kind === "task" && target?.key === "archive";
  const row = (lit: boolean) =>
    `flex min-w-0 items-center gap-2 rounded-control py-1.5 pr-3 pl-3 text-sm font-medium transition-colors pointer-coarse:py-2.5 ${
      lit ? "text-foreground" : "text-muted hover:text-foreground"
    }`;
  const fill = (current: boolean) => (current ? "bg-foreground/8" : "hover:bg-foreground/8");

  return (
    <div className="flex flex-col gap-px">
      {state.sidebar.show.archive !== "never" && (
        <Link
          href="/archive"
          data-tab="archive"
          draggable={false}
          aria-current={path === "/archive" ? "page" : undefined}
          className={
            over
              ? `${row(true)} bg-danger/20 text-danger!`
              : `${row(path === "/archive")} ${fill(path === "/archive")}`
          }
        >
          <Icon path={ICONS.trash} className="size-4.5" />
          <span className="truncate">{t("Корзина")}</span>
        </Link>
      )}
      <Link
        href="/state"
        title={label}
        aria-current={path === "/state" ? "page" : undefined}
        className={`${row(!usual || path === "/state")} ${fill(path === "/state")}`}
      >
        <Icon path={icon} className={`size-4.5 ${usual ? "" : "text-primary"}`} />
        <span className="truncate">{label}</span>
      </Link>
    </div>
  );
}
