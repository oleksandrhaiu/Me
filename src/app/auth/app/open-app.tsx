"use client";

import { useEffect } from "react";

/** Открывает приложение сразу, кнопка остаётся на случай, если браузер его не пустил. */
export function OpenApp({ link }: { link: string }) {
  useEffect(() => {
    window.location.href = link;
  }, [link]);
  return (
    <a href={link} className="btn btn-primary w-full py-3">
      Открыть Kunzite
    </a>
  );
}
