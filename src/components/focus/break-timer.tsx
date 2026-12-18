"use client";

import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { formatCountdown, formatDuration } from "@/components/today/format";
import { playSound } from "@/components/today/sounds";

/** Перерыв ни на что не влияет, поэтому считается на устройстве. */
export function BreakTimer({ minutes }: { minutes: number }) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => {
      const rest = endsAt - Date.now();
      setLeft(Math.max(0, rest));
      if (rest > 0) return;
      playSound("soft");
      setEndsAt(null);
    }, 500);
    return () => clearInterval(timer);
  }, [endsAt]);

  return (
    <button
      type="button"
      onClick={() => {
        setLeft(minutes * 60_000);
        setEndsAt(endsAt === null ? Date.now() + minutes * 60_000 : null);
      }}
      className="btn w-full max-w-sm py-3"
    >
      {endsAt === null
        ? t("Перерыв {0}", formatDuration(minutes))
        : t("Перерыв {0} · закончить", formatCountdown(left))}
    </button>
  );
}
