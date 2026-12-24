import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

/** Верх панели привычки: закрыть, что открыто, и справа одно действие. */
export function PanelHead({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="-mx-2 flex min-h-11 items-center gap-1">
      <button
        type="button"
        aria-label={t("Закрыть")}
        title={t("Закрыть")}
        onClick={onClose}
        className="icon-btn"
      >
        <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
      </button>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-muted">{title}</span>
      {children}
    </div>
  );
}
