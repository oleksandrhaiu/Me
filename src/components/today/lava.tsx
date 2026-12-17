import { useId } from "react";

/** Капли: место и размер в процентах от ширины, путь и время круга в секундах. */
const DROPS = [
  { left: -6, size: 34, path: "lava-a", time: 9, delay: 0 },
  { left: 18, size: 26, path: "lava-b", time: 7, delay: -3 },
  { left: 38, size: 38, path: "lava-a", time: 11, delay: -6 },
  { left: 62, size: 28, path: "lava-b", time: 8, delay: -1 },
  { left: 80, size: 34, path: "lava-a", time: 10, delay: -4 },
];

/**
 * Живая лава под содержимым: капли сливаются и расходятся, жар переливается, вокруг
 * дышит свечение. Родителю нужны relative и isolate, скругление берётся от него.
 */
export function Lava() {
  const id = useId();
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit]">
      <span className="lava-glow absolute -inset-1.5 rounded-[inherit]" />
      <span className="lava-heat absolute inset-0 overflow-hidden rounded-[inherit]">
        <svg className="absolute size-0">
          <filter id={id}>
            <feGaussianBlur stdDeviation="7" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
          </filter>
        </svg>
        <span className="absolute inset-0" style={{ filter: `url(#${id})` }}>
          {DROPS.map(({ left, size, path, time, delay }) => (
            <span
              key={left}
              style={{
                left: `${left}%`,
                width: `${size}%`,
                animation: `${path} ${time}s ease-in-out ${delay}s infinite alternate`,
              }}
              className="absolute top-1/2 aspect-square rounded-full bg-radial from-[#ffc145] via-[#ff5f0a] to-[#c81e00]"
            />
          ))}
        </span>
        {/* Корка: под ней текст читается и на самой горячей капле. */}
        <span className="absolute inset-0 rounded-[inherit] bg-[#2a0703]/38 shadow-[inset_0_1px_0_rgb(255_200_120/0.45),inset_0_0_1rem_rgb(255_120_20/0.5)]" />
      </span>
    </span>
  );
}
