"use client";

import { useEffect, useRef } from "react";
import { mountShader } from "@/components/shader";

/** Насколько вода выходит за край поля, в пикселях. */
const REACH = 56;

/**
 * Поле — магнит. Капли стягиваются к краю, сливаются в живую кромку и переливаются.
 * pull: 0 — воды нет, 1 — вся у поля, чуть больше 1 — всплеск в момент касания.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float scale;
uniform float time;
uniform float pull;
uniform float splash;
uniform vec2 mouse;
uniform float near;
const float REACH = ${REACH.toFixed(1)};

float box(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float join(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// Точка на краю поля: t от 0 до 1 обходит его кругом.
vec2 edge(float t, vec2 h) {
  float way = fract(t) * 4.0 * (h.x + h.y);
  if (way < 2.0 * h.x) return vec2(way - h.x, h.y);
  way -= 2.0 * h.x;
  if (way < 2.0 * h.y) return vec2(h.x, h.y - way);
  way -= 2.0 * h.y;
  if (way < 2.0 * h.x) return vec2(h.x - way, -h.y);
  way -= 2.0 * h.x;
  return vec2(-h.x, way - h.y);
}
float waves(vec2 p) {
  return sin(p.x * 0.045 + time * 2.1) * 0.5
    + sin(p.x * 0.021 - p.y * 0.05 - time * 1.5) * 0.7
    + sin((p.x + p.y) * 0.085 + time * 3.1) * 0.3;
}
// Расстояние до поверхности воды: внутри меньше нуля.
float water(vec2 p, vec2 h) {
  float body = box(p, h, 20.0);
  // Сначала летят капли, кромка растёт из них.
  float hold = smoothstep(0.3, 1.0, pull) * max(1.0, pull);
  float thick = (7.0 + waves(p) * 3.4 + splash * 5.0 * sin(body * 0.35 + time * 14.0)) * hold;
  // К курсору вода тянется горбом.
  thick += near * 13.0 * exp(-dot(p - mouse, p - mouse) / 2600.0) * hold;
  float d = body - thick;
  for (int i = 0; i < 9; i++) {
    float n = float(i);
    float seed = fract(sin(n * 91.7 + 3.1) * 4375.5);
    vec2 at = edge(n / 9.0 + time * (0.012 + 0.014 * seed), h);
    vec2 away = normalize(at / h + 0.001);
    // Каждая капля прилетает в свой черёд, потом дышит у самого края.
    float come = smoothstep(seed * 0.35, 0.65 + seed * 0.35, pull);
    float far = mix(44.0, 7.0 + 7.0 * sin(time * (0.9 + seed) + n * 2.0), come);
    float r = (4.0 + 5.0 * seed) * smoothstep(0.02, 0.35, pull);
    d = join(d, length(p - at - away * far) - r, 20.0);
  }
  return d;
}
// Перелив: сиреневый, синий, бирюзовый, розовый и тёплый блик.
vec3 shimmer(float t) {
  vec3 c = mix(vec3(0.46, 0.28, 1.0), vec3(0.16, 0.48, 1.0), smoothstep(0.0, 0.28, t));
  c = mix(c, vec3(0.24, 0.80, 0.94), smoothstep(0.24, 0.48, t));
  c = mix(c, vec3(0.72, 0.56, 1.0), smoothstep(0.50, 0.74, t));
  return mix(c, vec3(0.46, 0.28, 1.0), smoothstep(0.78, 1.0, t));
}
void main() {
  vec2 p = gl_FragCoord.xy / scale - size * 0.5;
  vec2 h = size * 0.5 - REACH;
  if (box(p, h, 20.0) < -4.0) { gl_FragColor = vec4(0.0); return; }

  float d = water(p, h);
  float fade = smoothstep(0.0, 0.25, pull);
  // К краю холста всё гаснет, чтобы не было видно границы.
  vec2 rim = size * 0.5 - abs(p);
  fade *= smoothstep(0.0, 14.0, min(rim.x, rim.y));

  float tone = fract(p.x * 0.0016 + p.y * 0.004 + waves(p * 0.6) * 0.09 + time * 0.09);
  vec3 tint = shimmer(tone);
  float glow = exp(-max(d, 0.0) / 11.0) * 0.5;
  float inside = smoothstep(0.75, -0.75, d);

  // Наклон поверхности: по нему ложатся блики, как на настоящей воде.
  vec2 e = vec2(1.5, 0.0);
  vec2 slope = vec2(water(p + e.xy, h) - water(p - e.xy, h), water(p + e.yx, h) - water(p - e.yx, h)) / 3.0;
  float bulge = exp(d / 5.0);
  vec2 ripple = vec2(cos(p.x * 0.11 + time * 2.6 + p.y * 0.07), sin(p.y * 0.13 - time * 2.2 + p.x * 0.05)) * 0.28;
  vec3 normal = normalize(vec3(slope * bulge * 1.5 + ripple, 1.0));
  float shine = pow(max(dot(normal, normalize(vec3(-0.45, 0.75, 0.75))), 0.0), 26.0);
  float caustic = pow(0.5 + 0.5 * sin(p.x * 0.07 + waves(p * 1.7) * 2.4 + time * 1.7), 5.0);

  vec3 color = tint * (0.5 + 0.55 * bulge) + tint * caustic * 0.55 + vec3(1.0) * shine * 0.95;
  float alpha = max(inside * 0.94, glow) * fade;
  vec3 lit = mix(tint * 0.95, color, inside);
  gl_FragColor = vec4(min(lit, 1.0) * alpha, alpha);
}`;

/**
 * Вода вокруг поля, пока в нём пишут. Родителю нужен relative. Холст лежит под текстом
 * страницы и рисует, только пока вода видна.
 */
export function Water() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const field = canvas?.parentElement;
    if (!canvas || !field) return;
    let on = field.contains(document.activeElement);
    let pull = 0;
    let speed = 0;
    let splash = 0;
    let near = 0;
    let over = false;
    const mouse: [number, number] = [0, 0];

    const shader = mountShader(canvas, FRAGMENT, {
      fps: 60,
      maxScale: 1.5,
      frame(time, step) {
        // Пружина с небольшим перелётом: вода прилипает, а не просто появляется.
        if (step === 1) pull = on ? 1 : 0;
        else {
          speed += ((on ? 1 : 0) - pull) * (on ? 20 : 60) * step;
          speed *= Math.exp(-(on ? 4.6 : 13) * step);
          pull += speed * step;
        }
        splash *= Math.exp(-5 * step);
        near += ((over ? 1 : 0) - near) * Math.min(1, step * 7);
        if (!on && pull < 0.01) {
          pull = speed = splash = 0;
          return null;
        }
        return { time: time % 1000, pull: Math.max(0, pull), splash, mouse, near };
      },
    });
    if (!shader) return;

    const onIn = () => {
      on = true;
      shader.start();
    };
    const onOut = (event: FocusEvent) => {
      on = field.contains(event.relatedTarget as Node | null);
      shader.start();
    };
    // Каждая буква пускает по воде рябь.
    const onInput = () => {
      splash = Math.min(1, splash + 0.45);
    };
    const onMove = (event: PointerEvent) => {
      if (!on || event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      mouse[0] = event.clientX - box.left - box.width / 2;
      mouse[1] = box.height / 2 - (event.clientY - box.top);
      over = Math.abs(mouse[0]) < box.width / 2 + 40 && Math.abs(mouse[1]) < box.height / 2 + 40;
    };
    field.addEventListener("focusin", onIn);
    field.addEventListener("focusout", onOut);
    field.addEventListener("input", onInput);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      shader.stop();
      field.removeEventListener("focusin", onIn);
      field.removeEventListener("focusout", onOut);
      field.removeEventListener("input", onInput);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        inset: -REACH,
        width: `calc(100% + ${REACH * 2}px)`,
        height: `calc(100% + ${REACH * 2}px)`,
      }}
      className="pointer-events-none absolute -z-1 max-w-none"
    />
  );
}
