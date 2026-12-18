"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useOnline, useQueue } from "./queue";

export function OfflineBanner() {
  const online = useOnline();
  const waiting = useQueue().length;

  return (
    <AnimatePresence>
      {!online && (
        <motion.p
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="fixed inset-x-4 bottom-20 z-20 mx-auto max-w-md rounded-control border border-white/10 bg-raised px-4 py-3 text-sm text-muted shadow-xl shadow-black/50 md:bottom-6"
        >
          {t("Нет сети. Задачи и привычки отмечай, остальное подождёт связи.")}
          {waiting > 0 && t(" Ожидает отправки: {0}", waiting)}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
