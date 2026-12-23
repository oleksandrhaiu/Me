"use client";

import { AnimatePresence, motion } from "motion/react";
import type { Ref } from "react";
import { DockItem, usePhoneCorner } from "@/components/shell/dock";
import { Icon, ICONS } from "@/components/icon";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { toastPlace } from "@/lib/rules/toast-place";
import { useToday, type Toast } from "./today-provider";

/** Слева от «+», в один ряд с ней: правый отступ — ширина капсулы или круглой кнопки. */
const BESIDE = {
  tasks: "right-[9.125rem] [&>*]:min-h-15.5",
  habits: "right-20 [&>*]:min-h-14",
};

/**
 * Всплывающие сообщения. На компьютере — справа снизу, в общей стопке. На телефоне место зависит от
 * смысла (lib/rules/toast-place.ts): важное сверху, с кнопкой — слева от «+», а мелочь о задаче
 * пишет сама её строка или карточка (task-tell.tsx).
 */
export function Toasts() {
  const { toasts } = useToday();
  const phone = useMedia(PHONE, false);
  const corner = usePhoneCorner();

  const inline = phone
    ? toasts.filter((toast) => toastPlace(toast) === "inline")
    : [];
  const top = phone
    ? toasts.filter((toast) => toastPlace(toast) === "top")
    : [];
  // Под пальцем место одно: новое сообщение сменяет прежнее.
  const low = phone
    ? toasts.filter((toast) => toastPlace(toast) === "thumb").slice(-1)
    : toasts;
  const beside =
    phone && (corner === "tasks" || corner === "habits") ? corner : null;

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {inline.map(({ id, title }) => (
          <p key={id}>{title}</p>
        ))}
      </div>
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.5rem)] z-50 flex flex-col gap-2 md:hidden"
      >
        <AnimatePresence initial={false}>
          {top.map((toast) => (
            <ToastPill key={toast.id} toast={toast} from={-24} />
          ))}
        </AnimatePresence>
      </div>
      <div
        aria-live="polite"
        className={`pointer-events-none fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-4 z-50 grid md:hidden ${
          beside ? BESIDE[beside] : "right-4"
        }`}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {beside &&
            low.map((toast) => (
              <ToastPill key={toast.id} toast={toast} from={16} tight />
            ))}
        </AnimatePresence>
      </div>
      <DockItem order="toasts">
        <div
          aria-live="polite"
          className="pointer-events-none flex w-full flex-col gap-2 md:items-end"
        >
          <AnimatePresence initial={false}>
            {!beside &&
              low.map((toast) => (
                <ToastPill key={toast.id} toast={toast} from={24} />
              ))}
          </AnimatePresence>
        </div>
      </DockItem>
    </>
  );
}

function ToastPill({
  toast,
  from,
  tight = false,
  ref,
}: {
  toast: Toast;
  /** Откуда выезжает, px: сверху или снизу. */
  from: number;
  /** Рядом с «+» тесно: у длинного текста значка нет. */
  tight?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  const action = toast.undo ?? toast.open;
  const failed = toast.tone === "error";
  const bare = tight && Boolean(action) && toast.title.length > 12;
  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: from, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{
        opacity: 0,
        y: from / 3,
        scale: 0.97,
        transition: { duration: 0.16 },
      }}
      transition={{ type: "spring", stiffness: 480, damping: 34 }}
      className={`pointer-events-auto flex max-w-full min-w-0 items-center gap-3 rounded-[1.9375rem] bg-raised/90 p-2 shadow-lg ring-1 shadow-shade/40 ring-foreground/8 backdrop-blur-xl ${
        tight ? "" : "max-md:min-h-13"
      } ${bare ? "pl-4" : ""}`}
    >
      {!bare && (
        <span
          aria-hidden
          className={`grid size-7 shrink-0 place-items-center rounded-full ${
            failed ? "bg-danger/15 text-danger" : "bg-done/15 text-done"
          }`}
        >
          <Icon
            path={
              failed ? ICONS.cross : toast.notice ? ICONS.bell : ICONS.check
            }
            className="size-3.5 [stroke-width:2.4]"
          />
        </span>
      )}
      <p
        className={`min-w-0 flex-1 text-sm leading-tight ${action ? "" : "pr-3"}`}
      >
        <span className="font-semibold">{toast.title}</span>
        {toast.body && (
          <span className="block truncate text-muted">{toast.body}</span>
        )}
      </p>
      {action && (
        <button
          type="button"
          onClick={action}
          className={`shrink-0 rounded-full py-2 text-sm font-semibold text-primary transition-colors hover:bg-foreground/8 pointer-coarse:py-3 ${
            tight ? "-ml-2 px-2.5" : "px-3.5"
          }`}
        >
          {toast.undo ? t("Отменить") : t("Открыть")}
        </button>
      )}
    </motion.div>
  );
}
