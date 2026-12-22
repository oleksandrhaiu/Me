"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { DockItem } from "@/components/shell/dock";
import { useOnline, useQueue } from "./queue";

export function OfflineBanner() {
  const online = useOnline();
  const waiting = useQueue().length;

  return (
    <DockItem order="offline" quiet>
      <AnimatePresence>
        {!online && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="pointer-events-auto w-full rounded-control border border-foreground/10 bg-raised px-4 py-3 text-sm text-muted shadow-xl shadow-shade/50"
          >
            {t("Нет сети. Задачи и привычки отмечай, остальное подождёт связи.")}
            {waiting > 0 && t(" Ожидает отправки: {0}", waiting)}
          </motion.p>
        )}
      </AnimatePresence>
    </DockItem>
  );
}
