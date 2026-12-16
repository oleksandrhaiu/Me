"use client";

import { Icon, ICONS } from "@/components/icon";
import type { ShareRequest } from "@/lib/people/types";
import { useShare } from "./share-dialog";

export function ShareButton({ item, label }: { item: ShareRequest; label: string }) {
  const share = useShare();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => share(item)}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
    >
      <Icon path={ICONS.share} className="size-4.5" />
    </button>
  );
}
