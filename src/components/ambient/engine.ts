import type { Layer } from "@/lib/rules/ambient";

/**
 * Движок частиц: один холст, один цикл. Каждый вид частицы нарисован один раз на своём маленьком
 * холсте и дальше только копируется, поэтому сотня снежинок почти ничего не стоит.
 */

const FRAME_MS = 1000 / 60;
/** Экран 4K не должен получить тысячу частиц. */
const MAX_AREA = 2.6;
/** После паузы (вкладка была скрыта) частицы не прыгают. */
const MAX_STEP_S = 0.05;
const SPRITE_PX = 64;

interface Particle {
  layer: number;
  x: number;
  y: number;
  size: number;
  fall: number;
  drift: number;
  alpha: number;
  phase: number;
}

const between = ([from, to]: readonly [number, number]) => from + Math.random() * (to - from);

function paint({ shape, color, soft = 0 }: Layer, css: string): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE_PX;
  const draw = sprite.getContext("2d")!;
  const half = SPRITE_PX / 2;
  draw.fillStyle = css || color;
  if (shape === "dot") {
    draw.beginPath();
    draw.arc(half, half, half, 0, Math.PI * 2);
    draw.fill();
  } else if (shape === "square") {
    draw.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  } else if (shape === "petal") {
    draw.beginPath();
    draw.ellipse(half, half, half, half * 0.52, 0.6, 0, Math.PI * 2);
    draw.fill();
  } else {
    draw.fillRect(half - 1, 0, 2, SPRITE_PX);
  }
  // Мягкий край и хвост капли: стираем лишнее градиентом, а не фильтром blur.
  if (soft > 0 || shape === "streak") {
    draw.globalCompositeOperation = "destination-in";
    const fade =
      shape === "streak"
        ? draw.createLinearGradient(0, 0, 0, SPRITE_PX)
        : draw.createRadialGradient(half, half, half * (1 - soft), half, half, half);
    fade.addColorStop(0, shape === "streak" ? "transparent" : "#000");
    fade.addColorStop(1, shape === "streak" ? "#000" : "transparent");
    draw.fillStyle = fade;
    draw.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  }
  return sprite;
}

/** Запускает частицы на холсте. share — какая часть от полного числа. Возвращает остановку. */
export function startAmbient(canvas: HTMLCanvasElement, layers: readonly Layer[], share = 1) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const draw = context;

  // Цвета темы лежат в переменных CSS: настоящий цвет отдаёт сам браузер.
  const probe = document.createElement("i");
  canvas.after(probe);
  const sprites = layers.map((layer) => {
    probe.style.color = layer.color;
    return paint(layer, getComputedStyle(probe).color);
  });
  probe.remove();

  let width = 0;
  let height = 0;
  let particles: Particle[] = [];
  let frame = 0;
  let last = 0;

  const spawn = (layer: number): Particle => {
    const { size, fall, drift, alpha } = layers[layer];
    return {
      layer,
      x: Math.random() * width,
      y: Math.random() * height,
      size: between(size),
      fall: between(fall),
      drift: between(drift),
      alpha: between(alpha),
      phase: Math.random() * Math.PI * 2,
    };
  };

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [oldWidth, oldHeight] = [width, height];
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    draw.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!width || !height) return;
    const area = Math.min(MAX_AREA, (width * height) / 1_000_000) * share;
    particles = layers.flatMap(({ count }, layer) => {
      const kept = particles.filter((item) => item.layer === layer);
      return Array.from({ length: Math.ceil(count * area) }, (_, index) => {
        const item = kept[index];
        if (!item) return spawn(layer);
        // Размер окна сменился — частицы растягиваются вместе с ним, а не рождаются заново.
        item.x *= width / oldWidth;
        item.y *= height / oldHeight;
        return item;
      });
    });
  }

  function step(now: number) {
    frame = requestAnimationFrame(step);
    // На экранах 120 Гц хватает 60 кадров.
    if (now - last < FRAME_MS - 2) return;
    const seconds = Math.min(MAX_STEP_S, (now - last) / 1000);
    last = now;
    draw.clearRect(0, 0, width, height);
    for (const item of particles) {
      const { shape, sway = 0, twinkle } = layers[item.layer];
      const { size } = item;
      item.x += item.drift * seconds;
      item.y += item.fall * seconds;
      item.phase += seconds * 0.9;
      // Ушла за край — вошла с другой стороны.
      const edge = size + sway;
      if (item.y > height + edge) {
        item.y = -edge;
        item.x = Math.random() * width;
      } else if (item.y < -edge) {
        item.y = height + edge;
        item.x = Math.random() * width;
      }
      if (item.x > width + edge) item.x = -edge;
      else if (item.x < -edge) item.x = width + edge;

      const wave = Math.sin(item.phase);
      draw.globalAlpha = twinkle
        ? item.alpha * (0.6 + 0.4 * Math.sin(item.phase * 1.7))
        : item.alpha;
      const x = item.x + wave * sway;
      const tall = shape === "petal" ? size * (0.45 + 0.55 * Math.abs(wave)) : size;
      draw.drawImage(sprites[item.layer], x - size / 2, item.y - tall / 2, size, tall);
    }
  }

  const play = () => {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  resize();
  play();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", play);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange", play);
  };
}
