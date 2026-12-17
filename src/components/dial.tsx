"use client";

import { useId, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const RADIUS = 46;
const KEYS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };

interface Slider {
  label: string;
  /** Подпись значения для скринридера. */
  text: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

/** Точка на окружности: доля круга отсчитывается сверху по часовой стрелке. */
const point = (at: number, radius: number) => {
  const angle = (at - 0.25) * 2 * Math.PI;
  // Округление держит одинаковой разметку сервера и браузера.
  return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)].map(
    (value) => Math.round(value * 100) / 100,
  );
};

/**
 * Круг — главное на экранах фокуса, сна и игр. С `slider` его можно крутить: мышью,
 * пальцем или стрелками.
 */
export function Dial({
  from = 0,
  length,
  ticks = 24,
  marks = [],
  now,
  lively = false,
  slider,
  children,
}: {
  /** Начало и длина дуги в долях круга. */
  from?: number;
  length: number;
  ticks?: number;
  marks?: { at: number; label: string }[];
  /** Точка текущего времени. */
  now?: number;
  lively?: boolean;
  slider?: Slider;
  children: ReactNode;
}) {
  const id = useId();
  const part = Math.min(1, Math.max(0, length));

  const set = (value: number) => {
    if (!slider) return;
    const next = Math.min(slider.max, Math.max(slider.min, value));
    if (next !== slider.value) slider.onChange(next);
  };
  function turn(event: PointerEvent<SVGCircleElement>) {
    if (!slider) return;
    const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const at = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    const value = Math.round((at * slider.max) / slider.step) * slider.step;
    // Через верхнюю точку круг не перескакивает: там начало и конец.
    const jump = event.type === "pointermove" && Math.abs(value - slider.value) > slider.max / 2;
    set(jump ? (slider.value > slider.max / 2 ? slider.max : slider.min) : value);
  }
  function onKeyDown(event: KeyboardEvent) {
    const by = KEYS[event.key];
    if (!slider || !by) return;
    event.preventDefault();
    set((Math.round(slider.value / slider.step) + by) * slider.step);
  }

  return (
    <div className="relative size-72 max-w-full">
      <div
        aria-hidden
        className={`pointer-events-none absolute -inset-x-8 -inset-y-16 rounded-full blur-3xl transition-colors duration-1000 ${
          lively ? "bg-primary/25" : "bg-primary/12"
        }`}
      />
      <svg
        viewBox="0 0 100 100"
        {...(slider
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": slider.label,
              "aria-valuemin": slider.min,
              "aria-valuemax": slider.max,
              "aria-valuenow": slider.value,
              "aria-valuetext": slider.text,
              onKeyDown,
            }
          : { "aria-hidden": true })}
        className="group/dial relative size-full overflow-visible outline-none"
      >
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="90" y1="10" x2="10" y2="90">
            <stop offset="0" stopColor="var(--color-glow)" />
            <stop offset="1" stopColor="var(--color-primary)" />
          </linearGradient>
        </defs>
        {Array.from({ length: ticks }, (_, index) => {
          const at = index / ticks;
          const [x1, y1] = point(at, 41);
          const [x2, y2] = point(at, 39);
          const lit = part > 0 && (at - from + 1) % 1 <= part;
          return (
            <line
              key={index}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              strokeWidth="0.8"
              strokeLinecap="round"
              className={`transition-colors duration-300 ${lit ? "stroke-glow/80" : "stroke-white/15"}`}
            />
          );
        })}
        {marks.map(({ at, label }) => {
          const [x, y] = point(at, 34);
          return (
            <text
              key={label}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-muted font-mono text-[3.6px]"
            >
              {label}
            </text>
          );
        })}
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="2.5"
          className="stroke-white/8"
        />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="3.5"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray={`${part} 1`}
          opacity={part > 0 ? 1 : 0}
          transform={`rotate(${from * 360 - 90} 50 50)`}
          className={`transition-[stroke-dasharray] ${slider ? "duration-200 ease-out" : "duration-1000 ease-linear"}`}
        />
        {now !== undefined && (
          <circle
            cx={point(now, RADIUS)[0]}
            cy={point(now, RADIUS)[1]}
            r="2.4"
            strokeWidth="1.4"
            className="fill-foreground stroke-background"
          />
        )}
        {slider && (
          <>
            <g
              style={{ transform: `rotate(${part * 360}deg)` }}
              className="origin-center transition-transform duration-200 ease-out"
            >
              <circle
                cx="50"
                cy={50 - RADIUS}
                r="7.5"
                className="fill-foreground/30 opacity-0 transition-opacity group-focus-visible/dial:opacity-100"
              />
              <circle
                cx="50"
                cy={50 - RADIUS}
                r="4"
                strokeWidth="1.6"
                className="fill-foreground stroke-primary"
              />
            </g>
            {/* Широкая невидимая дорожка: за тонкое кольцо пальцем не ухватиться. */}
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="transparent"
              strokeWidth="16"
              pointerEvents="stroke"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                turn(event);
              }}
              onPointerMove={(event) => event.buttons > 0 && turn(event)}
              className="cursor-grab touch-none active:cursor-grabbing"
            />
          </>
        )}
      </svg>
      <div className="pointer-events-none absolute inset-[17%] flex flex-col items-center justify-center gap-1 text-center">
        {children}
      </div>
    </div>
  );
}

/** Главное число в круге. Длинное пишется мельче, чтобы не упереться в деления. */
export function DialValue({ children }: { children: string }) {
  return (
    <p
      className={`leading-none font-extrabold whitespace-nowrap tabular-nums ${children.length > 7 ? "text-4xl" : "text-5xl"}`}
    >
      {children}
    </p>
  );
}

/** Левая половина экрана: круг и то, что к нему относится, по центру. */
export function Hero({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="relative flex min-w-0 flex-col items-center gap-7 py-4 lg:min-h-[calc(100dvh-11rem)] lg:justify-center"
    >
      {children}
    </section>
  );
}

/** Сетка экранов с кругом: круг слева, шкала или список справа. */
export const HERO_GRID = "grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_26rem]";
