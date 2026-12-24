"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { desktopVersion, inDesktopApp } from "@/lib/desktop";
import { t } from "@/lib/i18n";
import { needsUpdate } from "@/lib/rules/desktop";

const DOWNLOAD = "https://github.com/oleksandrhaiu/gloria/releases/latest/download/";
const HIDDEN = "update-hidden";

/**
 * Плашка в приложении для Mac и Windows, если вышла новая версия. Кнопка скачивает установщик
 * в обычном браузере: так обновляются и старые версии, которые сами этого не умеют.
 */
export function UpdateBanner({ preview }: { preview?: string }) {
  const [latest, setLatest] = useState<string | null>(preview ?? null);

  useEffect(() => {
    if (preview || !inDesktopApp()) return;
    void (async () => {
      const [installed, answer] = await Promise.all([
        desktopVersion(),
        fetch("/api/desktop").then((response) => (response.ok ? response.json() : null)),
      ]).catch(() => [null, null]);
      const version: unknown = answer?.version;
      if (typeof version !== "string" || sessionStorage.getItem(HIDDEN) === version) return;
      if (needsUpdate(installed, version)) setLatest(version);
    })();
  }, [preview]);

  const file = globalThis.navigator?.userAgent.includes("Windows")
    ? "Gloria-Setup.exe"
    : "Gloria.dmg";

  return (
    <AnimatePresence>
      {latest && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="fixed inset-x-4 top-[calc(var(--top)+0.5rem)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-control border border-foreground/10 bg-raised py-2 pr-2 pl-4 shadow-xl shadow-shade/50 md:top-[calc(var(--top)+4.25rem)]"
        >
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-bold">{t("Вышла версия {0}", latest)}</span>
            <span className="block text-muted">{t("Поставь её поверх этой")}</span>
          </span>
          <a href={DOWNLOAD + file} className="btn btn-primary btn-sm">
            {t("Обновить")}
          </a>
          <button
            type="button"
            aria-label={t("Позже")}
            title={t("Позже")}
            onClick={() => {
              if (!preview) sessionStorage.setItem(HIDDEN, latest);
              setLatest(null);
            }}
            className="icon-btn"
          >
            <Icon path={ICONS.cross} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
