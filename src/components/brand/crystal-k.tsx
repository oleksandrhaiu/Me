type Point = [x: number, y: number];
type Four = [number, number, number, number];

interface Shape {
  length: number;
  /** Половина ширины. */
  width: number;
  /** Где у каждого ребра начинается и кончается огранка концов, считая от своего конца. */
  low: Four;
  high: Four;
  tip: number;
  base: number;
  /** Цвета от основания к вершине. */
  colors: [offset: number, color: string][];
  shade: string;
  /** Внутри у основания горит огонь. */
  fire?: boolean;
}

const VIOLET = "#1d0a55";

const STEM: Shape = {
  length: 368,
  width: 47,
  low: [70, 44, 58, 88],
  high: [84, 56, 70, 104],
  tip: -6,
  base: 4,
  colors: [
    [0, "#5f2fd6"],
    [0.35, "#9a5cf6"],
    [0.7, "#cf8bff"],
    [1, "#f0c9ff"],
  ],
  shade: VIOLET,
};

const ARM: Shape = {
  length: 266,
  width: 42,
  low: [74, 96, 66, 45],
  high: [62, 40, 66, 92],
  tip: 10,
  base: 0,
  colors: [
    [0, "#ff7a3d"],
    [0.3, "#ff7f8f"],
    [0.62, "#f07fd8"],
    [1, "#d9a6ff"],
  ],
  shade: "#57104f",
  fire: true,
};

const LEG: Shape = {
  length: 266,
  width: 42,
  low: [45, 66, 96, 74],
  high: [92, 62, 44, 66],
  tip: -6,
  base: 0,
  colors: [
    [0, "#ff8a45"],
    [0.28, "#f2679c"],
    [0.62, "#b057e6"],
    [1, "#8a5cff"],
  ],
  shade: "#3d0a5c",
  fire: true,
};

const round = (value: number) => Math.round(value * 10) / 10;
const join = (points: Point[]) => points.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");
const mix = (a: Point, b: Point, part: number): Point => [
  a[0] + (b[0] - a[0]) * part,
  a[1] + (b[1] - a[1]) * part,
];

/** Призма: три видимые грани и огранённые концы. Растёт вверх из точки (0, 0). */
function Crystal({ id, shape, simple }: { id: string; shape: Shape; simple: boolean }) {
  const { length, low, high, colors, shade, fire } = shape;
  const width = shape.width + (simple ? 3 : 0);
  const edges = [-width, -width * 0.28, width * 0.5, width];
  const from = edges.map((x, i): Point => [x, -low[i]]);
  const to = edges.map((x, i): Point => [x, high[i] - length]);
  const top: Point = [shape.tip, -length];
  const bottom: Point = [shape.base, 0];
  const at = (edge: number, part: number) => mix(from[edge], to[edge], part);
  const outline = join([bottom, from[0], to[0], top, to[3], from[3]]);

  const faces: [points: Point[], fill: string, opacity: number][] = [
    [[from[0], to[0], to[1], from[1]], "#fff", 0.3],
    [[from[2], to[2], to[3], from[3]], shade, 0.5],
    [[to[0], top, to[1]], "#fff", 0.62],
    [[to[1], top, to[2]], "#fff", 0.22],
    [[to[2], top, to[3]], shade, 0.2],
    [[from[0], bottom, from[1]], fire ? "#fff" : shade, fire ? 0.26 : 0.1],
    [[from[1], bottom, from[2]], shade, fire ? 0.08 : 0.3],
    [[from[2], bottom, from[3]], shade, fire ? 0.36 : 0.58],
  ];
  // Отражения и штрихи роста видно только крупно, мелко они превращаются в грязь.
  if (!simple) {
    faces.push(
      [[at(1, 0.34), at(2, 0.62), at(2, 0.82), at(1, 0.56)], "#fff", 0.16],
      [[at(2, 0.2), at(3, 0.36), at(3, 0.5), at(2, 0.36)], "#fff", 0.1],
    );
  }
  const between = (edge: number, side: number, start: number, end: number): [Point, Point] => [
    mix(at(edge, start), at(edge + 1, start), side),
    mix(at(edge, end), at(edge + 1, end), side),
  ];
  const lines: [ends: [Point, Point], opacity: number, width: number][] = simple
    ? []
    : [
        [between(0, 0.5, 0.12, 0.7), 0.3, 1.6],
        [between(1, 0.4, 0.05, 0.3), 0.28, 1.4],
        [between(1, 0.7, 0.7, 0.95), 0.3, 1.4],
        [[from[1], to[1]], 0.75, 2.2],
        [[to[1], top], 0.95, 2.4],
        [[to[0], to[1]], 0.5, 1.6],
        [[to[1], to[2]], 0.4, 1.6],
        [[to[2], top], 0.45, 1.6],
        [[from[2], to[2]], 0.2, 1.4],
      ];

  return (
    <>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={-length}>
        {colors.map(([offset, color]) => (
          <stop key={offset} offset={offset} stopColor={color} />
        ))}
      </linearGradient>
      <polygon points={outline} fill={`url(#${id})`} />
      {fire && (
        <>
          <radialGradient id={`${id}-fire`} gradientUnits="userSpaceOnUse" cx="0" cy="-34" r="150">
            <stop stopColor="#fff0c2" />
            <stop offset="0.28" stopColor="#ffb25e" stopOpacity="0.9" />
            <stop offset="0.62" stopColor="#ff6a4a" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ff5a8a" stopOpacity="0" />
          </radialGradient>
          <polygon points={outline} fill={`url(#${id}-fire)`} fillOpacity="0.9" />
        </>
      )}
      {faces.map(([points, fill, opacity], index) => (
        <polygon key={index} points={join(points)} fill={fill} fillOpacity={opacity} />
      ))}
      {lines.map(([[a, b], opacity, thickness], index) => (
        <path
          key={index}
          d={`M${round(a[0])} ${round(a[1])}L${round(b[0])} ${round(b[1])}`}
          stroke="#fff"
          strokeOpacity={opacity}
          strokeWidth={thickness}
        />
      ))}
    </>
  );
}

export type CrystalName = "stem" | "arm" | "leg";

const PARTS: [name: CrystalName, shape: Shape, place: string][] = [
  ["leg", LEG, "translate(222 257) rotate(137)"],
  ["arm", ARM, "translate(222 255) rotate(43)"],
  ["stem", STEM, "translate(160 440)"],
];

/** Знак: буква K из трёх кристаллов кунцита. */
export function CrystalK({
  id,
  simple = false,
  only,
  className,
}: {
  /** У каждого знака на странице свой: по нему грани находят свои цвета. */
  id: string;
  /** Для размеров меньше 40 px. */
  simple?: boolean;
  /** Один кристалл на своём месте: заставка двигает каждый отдельно. */
  only?: CrystalName;
  className?: string;
}) {
  return (
    <svg aria-hidden viewBox="106 62 312 390" fill="none" className={className}>
      {PARTS.filter(([name]) => !only || name === only).map(([name, shape, place]) => (
        <g key={name} data-crystal={name}>
          <g transform={place}>
            <Crystal id={`${id}-${name}`} shape={shape} simple={simple} />
          </g>
        </g>
      ))}
    </svg>
  );
}
