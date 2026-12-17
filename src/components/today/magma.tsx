"use client";

import { useEffect, useRef } from "react";

const FRAME_MS = 1000 / 30;

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/**
 * Плиты остывшей корки плывут по расплаву. Трещина — граница двух ближайших плит,
 * местами корка проплавлена насквозь. Чем больше жар, тем шире и ярче трещины.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float heat;

vec2 hash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i).x, hash(i + vec2(1.0, 0.0)).x, f.x),
    mix(hash(i + vec2(0.0, 1.0)).x, hash(i + 1.0).x, f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < 4; i++) { sum += part * noise(p); p = p * 2.03 + 7.1; part *= 0.5; }
  return sum;
}
float crack(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  float near = 8.0, next = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 at = vec2(float(x), float(y));
    vec2 h = hash(cell + at);
    float d = length(at + 0.5 + 0.38 * sin(time * 0.35 + 6.2831 * h) - f);
    if (d < near) { next = near; near = d; } else if (d < next) next = d;
  }
  return next - near;
}
void main() {
  vec2 p = gl_FragCoord.xy / 46.0;
  p += vec2(time * 0.07, -time * 0.025);
  vec2 bend = vec2(fbm(p * 1.3 + time * 0.06), fbm(p * 1.3 + 9.0 - time * 0.05));
  float gap = crack(p + (bend - 0.5) * 1.5);
  float pulse = 0.75 + 0.5 * fbm(p * 0.8 - time * 0.16);
  float width = mix(0.07, 0.15, heat);
  float melt = exp(-gap / width) * pulse;
  melt += smoothstep(0.62, 0.95, fbm(p * 0.9 + bend + time * 0.05)) * mix(0.5, 1.1, heat);
  float halo = exp(-gap / (width * 3.5)) * pulse * 0.5;

  float grain = fbm(p * 7.0);
  vec3 color = mix(vec3(0.070, 0.050, 0.085), vec3(0.165, 0.105, 0.135), grain);
  color += vec3(0.55, 0.09, 0.03) * halo;
  color = mix(color, vec3(0.80, 0.16, 0.03), smoothstep(0.12, 0.45, melt));
  color = mix(color, vec3(0.984, 0.50, 0.16), smoothstep(0.40, 0.80, melt));
  color = mix(color, vec3(1.0, 0.80, 0.36), smoothstep(0.80, 1.15, melt));
  gl_FragColor = vec4(color, 1.0);
}`;

/** Рисует магму и возвращает остановку. Нет WebGL — остаётся фон из CSS. */
function paint(canvas: HTMLCanvasElement, heat: () => number) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  // Один треугольник накрывает весь холст.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, "time");
  const heatAt = gl.getUniformLocation(program, "heat");

  let last = -FRAME_MS;
  let warm = heat();
  const draw = (now: number) => {
    // Один пиксель холста на пиксель экрана CSS: плашка маленькая, свечению чёткость не нужна.
    const { clientWidth: width, clientHeight: height } = canvas;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    warm += (heat() - warm) * 0.05;
    gl.uniform1f(time, now / 1000 + 40);
    gl.uniform1f(heatAt, warm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.style.opacity = "1";
  };

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  const loop = (now: number) => {
    if (now - last >= FRAME_MS - 2) {
      last = now;
      draw(now);
    }
    if (!still.matches) frame = requestAnimationFrame(loop);
  };
  const start = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  };
  const onLost = () => {
    cancelAnimationFrame(frame);
    canvas.style.opacity = "0";
  };
  // Размер меняется и когда движение выключено.
  const observer = new ResizeObserver(start);
  observer.observe(canvas);
  still.addEventListener("change", start);
  canvas.addEventListener("webglcontextlost", onLost);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    still.removeEventListener("change", start);
    canvas.removeEventListener("webglcontextlost", onLost);
    gl.deleteProgram(program);
  };
}

/**
 * Живая магма под содержимым. heat от 0 до 1: сколько трещин раскалено. Родителю нужны
 * relative и isolate, скругление берётся от него.
 */
export function Magma({ heat }: { heat: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef(heat);
  useEffect(() => {
    current.current = heat;
  }, [heat]);
  useEffect(() => {
    if (ref.current) return paint(ref.current, () => current.current);
  }, []);

  return (
    <span
      aria-hidden
      style={{ boxShadow: `0 0 ${1.5 + heat * 1.5}rem rgb(251 110 40 / ${0.22 + heat * 0.23})` }}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit] bg-[linear-gradient(100deg,#1a1119,#5c1a0c,#1f131c,#8a2c0c,#1a1119)] transition-shadow duration-700"
    >
      <canvas ref={ref} className="size-full opacity-0 transition-opacity duration-300" />
      {/* В середине, под текстом, корка остыла. Жар виден по краям. */}
      <span className="absolute inset-0 rounded-[inherit] bg-[radial-gradient(64%_78%_at_52%_50%,rgb(20_13_22/0.86)_35%,rgb(20_13_22/0.08))] ring-1 ring-[#ffb46b]/25 ring-inset" />
    </span>
  );
}
