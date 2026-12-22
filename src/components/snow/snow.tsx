"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useToday } from "@/components/today/today-provider";
import { findTheme, type Look, type Theme } from "@/lib/rules/appearance";
import { ASH, isWinter, SNOW } from "@/lib/rules/snow";
import { onSnow, snowOn } from "./setting";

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
  const wanted = useSyncExternalStore(
    onSnow,
    () => snowOn(prefs.look === "live"),
    () => false,
  );
  const still = useSyncExternalStore(
    onStill,
    () => window.matchMedia(STILL).matches,
    () => true,
  );
  if (still) return null;
  if (fog) return <Falling key="ash" ash />;
  return wanted && isWinter(dayDate) ? <Falling key="snow" /> : null;
}

/** Рисунок и шапки грузятся, только когда есть чему падать. */
function Falling({ ash = false }: { ash?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void Promise.all([import("./engine"), import("./caps")]).then(
      ([{ startSnow }, { startCaps }]) => {
        if (gone || !ref.current) return;
        const snow = startSnow(ref.current, ash ? ASH : SNOW);
        const stopCaps = ash ? undefined : startCaps(snow.puff, snow.burst);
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
  }, [ash]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 size-full ${ash ? "-z-1" : "z-[60]"}`}
    />
  );
}
