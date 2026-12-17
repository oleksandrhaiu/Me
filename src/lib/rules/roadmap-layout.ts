import { stageRows, type RoadmapItem } from "./roadmaps";

export interface Place {
  x: number;
  y: number;
}

/** Размеры блоков по уровням: этап, тема, пункт. Длинное название обрезается. */
export const NODE_SIZE = [
  { width: 220, height: 60 },
  { width: 230, height: 48 },
  { width: 210, height: 40 },
] as const;

const [STAGE, TOPIC, ITEM] = NODE_SIZE;
const ROW_GAP = 64;
const GAP = 10;
const TO_TOPIC = 84;
const TO_ITEM = 44;
const FORK = 28;

const heightOf = (count: number, size: number) => Math.max(0, count * (size + GAP) - GAP);

/**
 * Где стоят блоки: этапы сверху вниз по центру, темы по бокам, пункты ещё дальше. Место этапа —
 * на карте, остальных — от левого верхнего угла родителя. Сдвинутое руками остаётся на месте.
 */
export function layoutRoadmap(nodes: RoadmapItem[]): Map<string, Place> {
  const inside = new Map<string | null, RoadmapItem[]>();
  for (const node of nodes) {
    const list = inside.get(node.parentId);
    if (list) list.push(node);
    else inside.set(node.parentId, [node]);
  }
  const childrenOf = (id: string | null) => inside.get(id) ?? [];
  const places = new Map<string, Place>();
  const put = ({ id, x, y }: RoadmapItem, auto: Place) => {
    const place = x !== null && y !== null ? { x, y } : auto;
    places.set(id, place);
    return place;
  };
  const topicHeight = ({ id }: RoadmapItem) =>
    Math.max(TOPIC.height, heightOf(childrenOf(id).length, ITEM.height));

  let top = 0;
  for (const row of stageRows(childrenOf(null))) {
    const forked = row.length > 1;
    const columns = row.flatMap((stage, index) =>
      [true, false].map((left) => {
        const topics = childrenOf(stage.id).filter(
          (topic) => (forked ? index === 0 : topic.onLeft) === left,
        );
        const height = topics.reduce((sum, topic) => sum + topicHeight(topic) + GAP, -GAP);
        return { stage, left, topics, height };
      }),
    );
    const rowHeight = Math.max(STAGE.height, ...columns.map(({ height }) => height));

    row.forEach((stage, index) =>
      put(stage, {
        x: forked ? (index ? FORK : -FORK - STAGE.width) : -STAGE.width / 2,
        y: top + (rowHeight - STAGE.height) / 2,
      }),
    );
    for (const { left, topics, height } of columns) {
      let from = (STAGE.height - height) / 2;
      for (const topic of topics) {
        const own = topicHeight(topic);
        const { x } = put(topic, {
          x: left ? -TO_TOPIC - TOPIC.width : STAGE.width + TO_TOPIC,
          y: from + (own - TOPIC.height) / 2,
        });
        // Пункты встают с той стороны, где тема стоит на самом деле.
        const itemsLeft = x + TOPIC.width / 2 < STAGE.width / 2;
        const items = childrenOf(topic.id);
        const start = (TOPIC.height - heightOf(items.length, ITEM.height)) / 2;
        items.forEach((item, index) =>
          put(item, {
            x: itemsLeft ? -TO_ITEM - ITEM.width : TOPIC.width + TO_ITEM,
            y: start + index * (ITEM.height + GAP),
          }),
        );
        from += own + GAP;
      }
    }
    top += rowHeight + ROW_GAP;
  }
  return places;
}

const INDENT = 24;
const COLUMN = INDENT * 2 + ITEM.width + 96;
const COMPACT_GAP = 72;
/** Карта подбирается под форму экрана: в ширину чуть больше, чем в высоту. */
const SCREEN_RATIO = 1.6;

/**
 * Компактно: этапы идут змейкой по рядам, темы и пункты стоят под своим этапом. Длинная карта
 * помещается на экран, а не тянется вниз.
 */
export function layoutCompact(nodes: RoadmapItem[]): Map<string, Place> {
  const childrenOf = (id: string | null) => nodes.filter(({ parentId }) => parentId === id);
  const auto = new Map<string, Place>();
  const blocks = childrenOf(null).map((stage) => {
    let y = STAGE.height + GAP;
    for (const topic of childrenOf(stage.id)) {
      auto.set(topic.id, { x: INDENT, y });
      let inner = TOPIC.height + GAP;
      for (const item of childrenOf(topic.id)) {
        auto.set(item.id, { x: INDENT, y: inner });
        inner += ITEM.height + GAP;
      }
      y += inner;
    }
    return { id: stage.id, height: y - GAP };
  });

  const rowsOf = (count: number) =>
    Array.from({ length: Math.ceil(blocks.length / count) }, (_, row) =>
      blocks.slice(row * count, (row + 1) * count),
    );
  const tall = (row: typeof blocks) => Math.max(...row.map(({ height }) => height));
  const misfit = (count: number) => {
    const height = rowsOf(count).reduce((sum, row) => sum + tall(row) + COMPACT_GAP, 0);
    return Math.abs(Math.log((count * COLUMN) / height / SCREEN_RATIO));
  };
  let columns = 1;
  for (let count = 2; count <= blocks.length; count++) {
    if (misfit(count) < misfit(columns)) columns = count;
  }

  let top = 0;
  rowsOf(columns).forEach((row, index) => {
    row.forEach(({ id }, place) =>
      auto.set(id, { x: (index % 2 ? columns - 1 - place : place) * COLUMN, y: top }),
    );
    top += tall(row) + COMPACT_GAP;
  });
  return new Map(
    nodes.map(({ id, x, y }) => [id, x !== null && y !== null ? { x, y } : auto.get(id)!]),
  );
}

export interface Box extends Place {
  width: number;
  height: number;
}

export const GRID = 14;
const MAGNET = 9;

/**
 * Магнит: блок встаёт вровень с серединой или краем соседа, а если рядом никого — на сетку.
 * guides — линии, по которым выровнялись.
 */
export function snapToNeighbours(box: Box, others: Box[]) {
  const along = (start: "x" | "y", size: "width" | "height") => {
    let best: { shift: number; line: number } | null = null;
    for (const part of [0.5, 0, 1]) {
      const own = box[start] + box[size] * part;
      for (const other of others) {
        const line = other[start] + other[size] * part;
        const shift = line - own;
        if (Math.abs(shift) <= MAGNET && Math.abs(shift) < Math.abs(best?.shift ?? Infinity)) {
          best = { shift, line };
        }
      }
    }
    return {
      value: best ? box[start] + best.shift : Math.round(box[start] / GRID) * GRID,
      line: best?.line ?? null,
    };
  };
  const [x, y] = [along("x", "width"), along("y", "height")];
  return { x: x.value, y: y.value, guides: { x: x.line, y: y.line } };
}
