import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

/**
 * Верх панели привычки: закрыть, что открыто, и справа одно действие. С onBack слева — шаг назад к title,
 * а закрыть — справа.
 */
export function PanelHead({
  title,
  onClose,
  onBack,
  children,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children?: ReactNode;
}) {
  if (onBack) {
    return (
      <div className="-mx-2 flex min-h-11 items-center justify-between gap-1">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-11 min-w-0 items-center gap-1 rounded-control pr-3 text-sm font-semibold text-muted transition-colors hover:text-foreground active:bg-foreground/8"
        >
          <span className="grid size-9 shrink-0 place-items-center">
            <Icon path={ICONS.back} className="size-4.5" />
          </span>
          <span className="truncate">{title}</span>
        </button>
        {children && <div className="ml-auto flex shrink-0">{children}</div>}
        <button
          type="button"
          aria-label={t("Закрыть")}
          title={t("Закрыть")}
          onClick={onClose}
          className="icon-btn"
        >
          <Icon path={ICONS.cross} className="size-4.5" />
        </button>
      </div>
    );
  }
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
