const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/** Значения для шейдера в этом кадре. null — рисовать больше нечего, остановиться. */
type Frame = (seconds: number, step: number) => Record<string, number | [number, number]> | null;

/**
 * Рисует фрагментный шейдер на весь холст. Возвращает запуск и уборку или null, если
 * WebGL нет: тогда под холстом остаётся фон из CSS. Когда движение выключено в системе,
 * рисует один кадр.
 */
export function mountShader(
  canvas: HTMLCanvasElement,
  fragment: string,
  { fps, maxScale, frame }: { fps: number; maxScale: number; frame: Frame },
) {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  // Один треугольник накрывает весь холст.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  const locations = new Map<string, WebGLUniformLocation | null>();
  const set = (name: string, value: number | [number, number]) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    const at = locations.get(name)!;
    if (typeof value === "number") gl.uniform1f(at, value);
    else gl.uniform2f(at, ...value);
  };

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let last = 0;
  const loop = (now: number) => {
    request = 0;
    if (now - last >= 1000 / fps - 2) {
      // «Меньше движения» шейдер не останавливает: магма живёт, только нагревается медленнее.
      const step = Math.min(0.05, (now - last) / 1000);
      const values = frame(now / 1000, still.matches ? step / 3 : step);
      last = now;
      const { clientWidth: width, clientHeight: height } = canvas;
      const scale = Math.min(window.devicePixelRatio, maxScale);
      const size = [Math.round(width * scale), Math.round(height * scale)] as const;
      if (canvas.width !== size[0] || canvas.height !== size[1]) {
        [canvas.width, canvas.height] = size;
        gl.viewport(0, 0, ...size);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!values) return;
      set("size", [width, height]);
      set("scale", scale);
      for (const [name, value] of Object.entries(values)) set(name, value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    request = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!request) request = requestAnimationFrame(loop);
  };
  const onLost = () => {
    canvas.style.display = "none";
  };
  const observer = new ResizeObserver(start);
  observer.observe(canvas);
  still.addEventListener("change", start);
  canvas.addEventListener("webglcontextlost", onLost);
  return {
    start,
    stop() {
      cancelAnimationFrame(request);
      observer.disconnect();
      still.removeEventListener("change", start);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(program);
    },
  };
}
