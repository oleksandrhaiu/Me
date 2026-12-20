"use client";

import { useEffect, useRef } from "react";
import { isMinimal } from "./appearance";
import { mountShader } from "./shader";

/**
 * Густой расплав: тёмные пласты медленно расходятся, между ними видно жар. Чем больше heat,
 * тем меньше корки и больше огня. Корка отдаёт фиолетовым, чтобы плашка не выпадала из экрана.
 */
const FRAGMENT = `
precision highp float;
uniform float scale;
uniform float time;
uniform float heat;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += part * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.3;
    part *= 0.5;
  }
  return sum;
}
void main() {
  vec2 p = gl_FragCoord.xy / scale / 92.0;
  float t = time * 0.09;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(fbm(p + 1.9 * q + vec2(1.7 - t, 9.2)), fbm(p + 1.9 * q + vec2(8.3, 2.8 + t)));
  float flow = fbm(p + 1.7 * r);
  float vein = 1.0 - abs(2.0 * fbm(p * 1.25 + 1.8 * r - t) - 1.0);
  float hot = (flow - 0.5) * 1.5 + pow(vein, 5.0) * 0.55 + mix(0.06, 0.46, heat);

  vec3 color = mix(vec3(0.15, 0.07, 0.17), vec3(0.36, 0.06, 0.10), smoothstep(-0.10, 0.20, hot));
  color = mix(color, vec3(0.72, 0.13, 0.05), smoothstep(0.16, 0.46, hot));
  color = mix(color, vec3(0.93, 0.34, 0.07), smoothstep(0.44, 0.78, hot));
  color = mix(color, vec3(1.00, 0.67, 0.22), smoothstep(0.78, 1.10, hot));
  gl_FragColor = vec4(color, 1.0);
}`;

/**
 * Живая магма под содержимым. heat от 0 до 1 — сколько набрано до цели. Родителю нужны
 * relative и isolate, скругление берётся от него.
 */
export function Magma({ heat }: { heat: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef(heat);
  useEffect(() => {
    current.current = heat;
  }, [heat]);
  useEffect(() => {
    // В минимальном виде магмы нет: остаётся тихий градиент под ней, шейдер не крутится.
    if (!ref.current || isMinimal()) return;
    let warm = current.current;
    // Плашка маленькая и мягкая: хватает одной точки на пиксель и 30 кадров.
    const shader = mountShader(ref.current, FRAGMENT, {
      fps: 30,
      maxScale: 1,
      frame(time, step) {
        warm += (current.current - warm) * Math.min(1, step * 1.5);
        return { time: (time % 1000) + 40, heat: warm };
      },
    });
    shader?.start();
    return shader?.stop;
  }, []);

  return (
    <span
      aria-hidden
      style={{
        boxShadow: `0 0.25rem ${1 + heat * 1.25}rem rgb(239 90 28 / ${0.14 + heat * 0.24})`,
      }}
      className="magma-live pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit] bg-[linear-gradient(110deg,#3a1024,#a3240f_55%,#e2601a)] transition-shadow duration-700"
    >
      <canvas ref={ref} className="size-full" />
      {/* Под буквами жар тише, к краям ярче: белый текст читается всегда. */}
      <span className="absolute inset-0 rounded-[inherit] bg-[radial-gradient(75%_95%_at_50%_50%,rgb(26_8_18/0.5),rgb(26_8_18/0.06))] ring-1 ring-[#ffc58a]/30 ring-inset" />
    </span>
  );
}
