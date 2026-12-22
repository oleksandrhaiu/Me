"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, ICONS } from "@/components/icon";
import { stateLink } from "@/components/state-choices";
import { useDrag } from "@/components/today/drag";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";

/** Редкое — внизу под списками: корзина и «Состояние». На корзину можно бросить дело. */
export function SideFoot() {
  const { state } = useToday();
  const path = usePathname();
  const { dragged, target } = useDrag();
  const { usual, icon, label } = stateLink(state);
  const over = dragged?.kind === "task" && target?.key === "archive";
  const look = (current: boolean) => `icon-btn ${current ? "bg-white/8 text-foreground" : ""}`;

  return (
    <div className="flex items-center gap-2">
      {state.sidebar.show.archive !== "never" && (
        <Link
          href="/archive"
          data-tab="archive"
          draggable={false}
          aria-label={t("Корзина")}
          title={t("Корзина")}
          aria-current={path === "/archive" ? "page" : undefined}
          className={`${look(path === "/archive")} ${over ? "bg-danger/20 text-danger" : ""}`}
        >
          <Icon path={ICONS.trash} className="size-4.5" />
        </Link>
      )}
      <Link
        href="/state"
        title={label}
        className={`flex h-9 min-w-0 items-center gap-1.5 rounded-control px-1.5 text-[0.8125rem] font-medium transition-colors hover:bg-white/8 hover:text-foreground ${
          usual && path !== "/state" ? "text-muted" : "text-foreground"
        }`}
      >
        {/* Свой значок у слов: без него корзина рядом читалась как их значок. */}
        <Icon path={icon} className={`size-4.5 shrink-0 ${usual ? "" : "text-primary"}`} />
        <span className="truncate">{label}</span>
      </Link>
    </div>
  );
}
