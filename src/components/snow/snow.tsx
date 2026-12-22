"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useToday } from "@/components/today/today-provider";
import { findTheme, type Look, type Theme } from "@/lib/rules/appearance";
import { ASH, isWinter, SNOW, type SnowLevel } from "@/lib/rules/snow";
import { onSnow, snowLevel } from "./setting";

const STILL = "(prefers-reduced-motion: reduce)";
const onStill = (change: () => void) => {
  const query = window.matchMedia(STILL);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

/** Идёт ли туман темы с пеплом: он часть темы и от выбора фона не зависит. Снега тогда нет. */
export const hasFog = (look: Look, theme: Theme) =>
  look === "live" && Boolean(findTheme(theme).fog);

/** Снег поверх экрана, только зимой, а в теме с туманом — пепел под карточками. */
export function Snow() {
  const { dayDate, prefs } = useToday().state;
  const fog = hasFog(prefs.look, prefs.theme);
  const level = useSyncExternalStore(
    onSnow,
    () => snowLevel(prefs.look === "live"),
    (): SnowLevel => "off",
  );
  const still = useSyncExternalStore(
    onStill,
    () => window.matchMedia(STILL).matches,
    () => true,
  );
  if (still) return null;
  if (fog) return <Falling key="ash" kind="ash" />;
  return level !== "off" && isWinter(dayDate) ? <Falling key={level} kind={level} /> : null;
}

/** Рисунок и шапки грузятся, только когда есть чему падать. */
function Falling({ kind }: { kind: keyof typeof SNOW | "ash" }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void Promise.all([import("./engine"), import("./caps")]).then(
      ([{ startSnow }, { startCaps }]) => {
        if (gone || !ref.current) return;
        const snow = startSnow(ref.current, kind === "ash" ? ASH : SNOW[kind]);
        // Шапки не к лицу пеплу и едва заметному снегу.
        const stopCaps =
          kind === "ash" || kind === "faint" ? undefined : startCaps(snow.puff, snow.burst);
        stop = () => {
          snow.stop();
          stopCaps?.();
        };
      },
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [kind]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 size-full ${kind === "ash" ? "-z-1" : "z-[60]"}`}
    />
  );
}
