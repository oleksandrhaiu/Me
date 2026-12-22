"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useToday } from "@/components/today/today-provider";
import { findTheme, modeOf, type Theme } from "@/lib/rules/appearance";
import { ASH, isWinter, LIGHT_SNOW, SNOW, type SnowLayer } from "@/lib/rules/snow";
import { onSnow, snowOn } from "./setting";

const STILL = "(prefers-reduced-motion: reduce)";
const onStill = (change: () => void) => {
  const query = window.matchMedia(STILL);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

/** Идёт ли туман темы с пеплом: он часть темы и от выбора фона не зависит. Снега тогда нет. */
export const hasFog = (theme: Theme) => Boolean(findTheme(theme).fog);

/** Снег, только зимой: в тёмных темах поверх экрана, в светлых под карточками. В теме с туманом — пепел. */
export function Snow() {
  const { dayDate, prefs } = useToday().state;
  const fog = hasFog(prefs.theme);
  const wanted = useSyncExternalStore(onSnow, snowOn, () => false);
  const still = useSyncExternalStore(
    onStill,
    () => window.matchMedia(STILL).matches,
    () => true,
  );
  if (still) return null;
  if (fog) return <Falling key="ash" layers={ASH} under />;
  if (!wanted || !isWinter(dayDate)) return null;
  const mode = modeOf(prefs.theme);
  return mode === "light" ? (
    <Falling key={mode} layers={LIGHT_SNOW} under />
  ) : (
    <Falling key={mode} layers={SNOW} />
  );
}

/** Рисунок и шапки грузятся, только когда есть чему падать. */
function Falling({
  layers,
  under = false,
}: {
  layers: readonly SnowLayer[];
  /** Под карточками, а не поверх всего экрана. Шапок тогда нет: на белом они похожи на рваный край или воду. */
  under?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void Promise.all([import("./engine"), import("./caps")]).then(
      ([{ startSnow }, { startCaps }]) => {
        if (gone || !ref.current) return;
        const snow = startSnow(ref.current, layers);
        const stopCaps = under ? undefined : startCaps(snow.puff, snow.burst);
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
  }, [layers, under]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 size-full ${under ? "-z-1" : "z-[60]"}`}
    />
  );
}
