"use client";

import { AnimatePresence, motion } from "motion/react";
import { Icon, ICONS } from "@/components/icon";
import { PHONE, useMedia } from "@/components/use-media";
import { toastPlace } from "@/lib/rules/toast-place";
import { useToday } from "./today-provider";

/** Сообщение, которое на телефоне пишется у самой задачи: «Ссылка скопирована». */
export function useTaskTell(): { id: string; text: string } | null {
  const phone = useMedia(PHONE, false);
  const { toasts } = useToday();
  const toast = toasts.findLast((item) => toastPlace(item) === "inline");
  return phone && toast?.taskId
    ? { id: toast.taskId, text: toast.title }
    : null;
}

/** Строка под названием. Вслух её читает общий список в alerts.tsx. */
export function TaskTell({
  text,
  className = "",
}: {
  text: string | null;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.span
          aria-hidden
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className={`block overflow-hidden ${className}`}
        >
          <span className="flex items-center gap-1 text-xs leading-4 font-semibold text-primary">
            <Icon path={ICONS.check} className="size-3.5 [stroke-width:2.4]" />
            {text}
          </span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}
