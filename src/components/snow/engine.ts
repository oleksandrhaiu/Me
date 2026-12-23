import type { SnowLayer } from "@/lib/rules/snow";

/**
 * Снег на холсте: один холст, один цикл. Снежинка каждого слоя нарисована один раз и дальше только
 * копируется, поэтому сотни снежинок почти ничего не стоят.
 */

const FRAME_MS = 1000 / 60;
/** Экран 4K не должен получить тысячу снежинок. */
const MAX_AREA = 2.6;
/** После паузы (вкладка была скрыта) снежинки не прыгают. */
const MAX_STEP_S = 0.05;
const SPRITE_PX = 64;
/** Снег, который смахнули: подлетает, падает и тает. */
const MAX_POWDER = 220;
/** Шапка, которая разлетелась целиком: сколько крупинок на точку ширины и не больше скольких. */
const BURST_PER_PX = 0.28;
const MAX_BURST = 200;
const GRAVITY = 420;

interface Flake {
  layer: number;
  x: number;
  y: number;
  size: number;
  fall: number;
  drift: number;
  alpha: number;
  angle: number;
  /** Радиан в секунду. */
  spin: number;
}
interface Powder {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

/** Снял amount кусочков шапки в точке: speed — куда и как быстро шёл курсор, точек. */
export type Puff = (x: number, y: number, amount: number, speed: number) => void;

/** Вся шапка шириной width разлетается в стороны. amount — сколько её было, 0–1. */
export type Burst = (x: number, y: number, width: number, amount: number) => void;

const between = ([from, to]: readonly [number, number]) => from + Math.random() * (to - from);

/** Шесть лучей, на каждом пара веточек. Линии толстые: снежинка на экране всего 5–9 точек. */
function drawStar(draw: CanvasRenderingContext2D, half: number, color: string) {
  draw.strokeStyle = color;
  draw.lineWidth = SPRITE_PX * 0.085;
  draw.lineCap = "round";
  draw.translate(half, half);
  const [arm, fork, twig] = [half * 0.88, half * 0.5, half * 0.3];
  draw.beginPath();
  for (let index = 0; index < 6; index += 1) {
    draw.rotate(Math.PI / 3);
    draw.moveTo(0, 0);
    draw.lineTo(0, -arm);
    draw.moveTo(-twig, -fork - twig * 0.7);
    draw.lineTo(0, -fork);
    draw.lineTo(twig, -fork - twig * 0.7);
  }
  draw.stroke();
}

function paint({ soft, color = "#ffffff", star }: SnowLayer): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE_PX;
  const draw = sprite.getContext("2d")!;
  const half = SPRITE_PX / 2;
  if (star) {
    drawStar(draw, half, color);
    return sprite;
  }
  // Мягкий край — градиентом, а не фильтром blur.
  const fill = draw.createRadialGradient(half, half, half * (1 - soft), half, half, half);
  fill.addColorStop(0, color);
  fill.addColorStop(1, `${color}00`);
  draw.fillStyle = fill;
  draw.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  return sprite;
}

export function startSnow(
  canvas: HTMLCanvasElement,
  layers: readonly SnowLayer[],
): { stop: () => void; puff: Puff; burst: Burst } {
  const context = canvas.getContext("2d");
  if (!context) return { stop: () => {}, puff: () => {}, burst: () => {} };
  const draw = context;
  const sprites = layers.map(paint);
  // Смахнутый снег — крошка, а не снежинки.
  const crumb = paint({ ...layers[1], star: false, soft: 0.35 });

  let width = 0;
  let height = 0;
  let flakes: Flake[] = [];
  let powder: Powder[] = [];
  let frame = 0;
  let last = 0;

  const spawn = (layer: number): Flake => {
    const { size, fall, drift, alpha } = layers[layer];
    return {
      layer,
      x: Math.random() * width,
      y: Math.random() * height,
      size: between(size),
      fall: between(fall),
      drift: between(drift),
      alpha: between(alpha),
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.9,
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
    const area = Math.min(MAX_AREA, (width * height) / 1_000_000);
    flakes = layers.flatMap(({ count }, layer) => {
      const kept = flakes.filter((item) => item.layer === layer);
      return Array.from({ length: Math.ceil(count * area) }, (_, index) => {
        const item = kept[index];
        if (!item) return spawn(layer);
        // Размер окна сменился — снежинки растягиваются вместе с ним, а не рождаются заново.
        item.x *= width / oldWidth;
        item.y *= height / oldHeight;
        return item;
      });
    });
  }

  function step(now: number) {
    frame = requestAnimationFrame(step);
    // Снегопаду хватает 60 кадров, а смахнутый снег летит за курсором: ему — все, что даёт экран.
    if (powder.length === 0 && now - last < FRAME_MS - 2) return;
    const seconds = Math.min(MAX_STEP_S, (now - last) / 1000);
    last = now;
    draw.clearRect(0, 0, width, height);
    for (const item of flakes) {
      const { size } = item;
      item.x += item.drift * seconds;
      item.y += item.fall * seconds;
      if (item.y > height + size) {
        item.y = -size;
        item.x = Math.random() * width;
      }
      if (item.x > width + size) item.x = -size;
      else if (item.x < -size) item.x = width + size;
      draw.globalAlpha = item.alpha;
      const sprite = sprites[item.layer];
      if (!layers[item.layer].star) {
        draw.drawImage(sprite, item.x - size / 2, item.y - size / 2, size, size);
        continue;
      }
      item.angle += item.spin * seconds;
      draw.save();
      draw.translate(item.x, item.y);
      draw.rotate(item.angle);
      draw.drawImage(sprite, -size / 2, -size / 2, size, size);
      draw.restore();
    }
    if (powder.length === 0) return;
    for (const item of powder) {
      item.vy += GRAVITY * seconds;
      item.x += item.vx * seconds;
      item.y += item.vy * seconds;
      item.life -= seconds * 1.5;
      if (item.life <= 0) continue;
      draw.globalAlpha = Math.min(1, item.life * 1.4) * 0.9;
      draw.drawImage(crumb, item.x, item.y, item.size, item.size);
    }
    powder = powder.filter((item) => item.life > 0);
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
  return {
    puff(x, y, amount, speed) {
      const count = Math.min(MAX_POWDER - powder.length, Math.ceil(amount * 1.6));
      const push = Math.max(-160, Math.min(160, speed * 5));
      for (let index = 0; index < count; index += 1) {
        powder.push({
          // По всему пройденному пути, а не вокруг курсора: иначе часть летела бы впереди него.
          x: x - Math.random() * speed + (Math.random() - 0.5) * 12,
          y: y - Math.random() * 4,
          vx: push * (0.3 + Math.random() * 0.7) + (Math.random() - 0.5) * 50,
          vy: -30 - Math.random() * 70,
          size: 1.5 + Math.random() * 2.5,
          life: 0.7 + Math.random() * 0.5,
        });
      }
    },
    burst(x, y, wide, amount) {
      const count = Math.round(Math.min(MAX_BURST, wide * BURST_PER_PX) * amount);
      for (let index = 0; index < count; index += 1) {
        const place = Math.random();
        powder.push({
          x: x + place * wide,
          y: y - Math.random() * 5,
          // От середины к краям, как от толчка снизу.
          vx: (place - 0.5) * 260 + (Math.random() - 0.5) * 140,
          vy: -60 - Math.random() * 150,
          size: 1.5 + Math.random() * 3,
          life: 0.8 + Math.random() * 0.6,
        });
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", play);
    },
  };
}
