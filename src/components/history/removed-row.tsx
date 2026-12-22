"use client";

import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

/** Строка убранного: дело в корзине и привычка в архиве выглядят одинаково. */
export function RemovedRow({
  title,
  done = false,
  onRestore,
  onDelete,
}: {
  title: string;
  done?: boolean;
  onRestore: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="row-line flex min-h-12 items-center gap-1 rounded-control py-1 pr-1.5 pl-3.5 transition-colors duration-150 hover:bg-foreground/5">
      <span className={`min-w-0 flex-1 truncate ${done ? "text-muted line-through" : ""}`}>
        {title}
      </span>
      <button
        type="button"
        aria-label={`${t("Вернуть")}: ${title}`}
        onClick={onRestore}
        className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:min-h-11"
      >
        {t("Вернуть")}
      </button>
      <button
        type="button"
        aria-label={`${t("Удалить насовсем")}: ${title}`}
        title={t("Удалить насовсем")}
        onClick={onDelete}
        className="icon-btn hover:text-danger"
      >
        <Icon path={ICONS.trash} />
      </button>
    </li>
  );
}
