"use client";

import { t } from "@/lib/i18n";
import { useEffect } from "react";

/** Открывает приложение сразу, кнопка остаётся на случай, если браузер его не пустил. */
export function OpenApp({ link }: { link: string }) {
  useEffect(() => {
    window.location.href = link;
  }, [link]);
  return (
    <a href={link} className="btn btn-primary w-full py-3">
      {t("Открыть Kunzite")}
    </a>
  );
}
