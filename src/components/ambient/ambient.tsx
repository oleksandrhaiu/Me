"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { BACKDROP_KEY } from "@/components/orbs";
import { useToday } from "@/components/today/today-provider";
import { AMBIENTS, type Ambient, isWinter } from "@/lib/rules/ambient";
import { findTheme } from "@/lib/rules/appearance";
import { snowOn, onSnow } from "./snow";

/** Шапки снега нарастают за минуту такими шагами: между ними высоту ведёт сам браузер. */
const CAP_STEPS = 12;
const CAP_STEP_MS = 5000;

const STILL = "(prefers-reduced-motion: reduce)";
const onStill = (change: () => void) => {
  const query = window.matchMedia(STILL);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const onBackdrop = (change: () => void) => {
  window.addEventListener(BACKDROP_KEY, change);
  return () => window.removeEventListener(BACKDROP_KEY, change);
};

/**
 * Живые слои: зимой снег поверх экрана и круглый год эффект темы за ним. Движок грузится, только когда есть что рисовать.
 */
export function AmbientLayer() {
  const { dayDate, prefs } = useToday().state;
  const live = prefs.look === "live";
  const snowWanted = useSyncExternalStore(
    onSnow,
    () => snowOn(live),
    () => false,
  );
  const still = useSyncExternalStore(
    onStill,
    () => window.matchMedia(STILL).matches,
    () => true,
  );
  const backdrop = useSyncExternalStore(
    onBackdrop,
    () => document.documentElement.dataset.backdrop,
    () => "off",
  );
  if (still) return null;
  const { ambient } = findTheme(prefs.theme);
  return (
    <>
      {snowWanted && isWinter(dayDate) && <Particles name="snow" share={1} />}
      {/* key: у новой темы другие цвета, частицы рисуем заново. */}
      {ambient && live && backdrop !== "off" && (
        <Particles key={prefs.theme} name={ambient} share={backdrop === "calm" ? 0.7 : 1} />
      )}
    </>
  );
}

function Particles({ name, share }: { name: Ambient; share: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const snow = name === "snow";

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void import("./engine").then(({ startAmbient }) => {
      if (!gone && ref.current) stop = startAmbient(ref.current, AMBIENTS[name], share);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [name, share]);

  useEffect(() => {
    if (!snow) return;
    const root = document.documentElement;
    root.dataset.snow = "";
    let step = 0;
    const grow = () => {
      step += 1;
      root.style.setProperty("--snow-cap", String(step / CAP_STEPS));
      if (step >= CAP_STEPS) clearInterval(timer);
    };
    const timer = setInterval(grow, CAP_STEP_MS);
    const first = requestAnimationFrame(grow);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(first);
      delete root.dataset.snow;
      root.style.removeProperty("--snow-cap");
    };
  }, [snow]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 size-full ${snow ? "z-[60]" : "-z-1"}`}
    />
  );
}
