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
