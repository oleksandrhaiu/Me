"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";
import { stateLink } from "@/components/state-choices";
import { useToday } from "@/components/today/today-provider";

/** Вход в «Состояние» в колонке слева, под списками: тихая строка, как строки списков. */
export function StateRow() {
  const { state } = useToday();
  const { usual, icon, label } = stateLink(state);
  const current = usePathname() === "/state";
  return (
    <div className="border-t border-white/5 pt-2.5">
      <Link
        href="/state"
        aria-current={current ? "page" : undefined}
        className={`flex items-center gap-2 rounded-control py-1.5 pr-3 pl-3 font-semibold transition-colors pointer-coarse:py-2.5 ${
          current
            ? "bg-white/8 text-foreground"
            : usual
              ? "text-muted hover:text-foreground"
              : "text-foreground"
        }`}
      >
        <Icon path={icon} className={`size-4.5 ${usual ? "" : "text-primary"}`} />
        <span className="min-w-0 truncate">{label}</span>
      </Link>
    </div>
  );
}
