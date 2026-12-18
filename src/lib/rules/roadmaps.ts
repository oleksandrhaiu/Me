import { t } from "@/lib/i18n";
import { RuleError } from "./error";

export const MAX_ROADMAPS = 50;
export const MAX_ROADMAP_NODES = 400;
/** Этап, тема, пункт. */
export const MAX_ROADMAP_DEPTH = 3;

export interface RoadmapNode {
  id: string;
  parentId: string | null;
  done: boolean;
}

const childrenOf = <T extends RoadmapNode>(nodes: T[], id: string | null) =>
  nodes.filter((node) => node.parentId === id);

function findNode<T extends RoadmapNode>(nodes: T[], id: string): T {
  const node = nodes.find((item) => item.id === id);
  if (!node) throw new RuleError(t("Блок не найден"), 404);
  return node;
}

/** У этапа глубина 1. */
export function nodeDepth(nodes: RoadmapNode[], id: string): number {
  const { parentId } = findNode(nodes, id);
  return parentId === null ? 1 : nodeDepth(nodes, parentId) + 1;
}

export function assertCanAddNode(nodes: RoadmapNode[], parentId: string | null) {
  if (nodes.length >= MAX_ROADMAP_NODES) {
    throw new RuleError(t("В карте не больше {0} блоков", MAX_ROADMAP_NODES));
  }
  if (parentId !== null && nodeDepth(nodes, parentId) >= MAX_ROADMAP_DEPTH) {
    throw new RuleError(t("Глубже вложить нельзя"));
  }
}

/** Блок с вложенными считается сам, отмечают только то, что внутри. */
export function assertCanMarkNode(nodes: RoadmapNode[], id: string) {
  findNode(nodes, id);
  if (childrenOf(nodes, id).length > 0) throw new RuleError(t("Отметь то, что внутри"));
}

/** Сколько уровней занимает блок вместе со вложенными. */
function nodeHeight(nodes: RoadmapNode[], id: string): number {
  return 1 + Math.max(0, ...childrenOf(nodes, id).map((child) => nodeHeight(nodes, child.id)));
}

/** Вложенное переезжает вместе с блоком, поэтому тоже должно поместиться в три уровня. */
export function canMoveNode(nodes: RoadmapNode[], id: string, parentId: string | null): boolean {
  findNode(nodes, id);
  for (let above = parentId; above !== null; above = findNode(nodes, above).parentId) {
    if (above === id) return false;
  }
  const depth = parentId === null ? 0 : nodeDepth(nodes, parentId);
  return depth + nodeHeight(nodes, id) <= MAX_ROADMAP_DEPTH;
}

/** В новом порядке должны быть все блоки одного уровня, каждый по разу. */
export function assertNodeOrder(nodes: RoadmapNode[], parentId: string | null, ids: string[]) {
  const siblings = new Set(childrenOf(nodes, parentId).map((node) => node.id));
  const same =
    ids.length === siblings.size &&
    new Set(ids).size === ids.length &&
    ids.every((id) => siblings.has(id));
  if (!same) throw new RuleError(t("Карта изменилась. Обнови страницу"));
}

/** Считаем только блоки без вложенных. С id — внутри одного блока, иначе по всей карте. */
export function roadmapProgress(
  nodes: RoadmapNode[],
  id: string | null = null,
): { done: number; total: number } {
  const children = childrenOf(nodes, id);
  if (children.length === 0) {
    return id === null
      ? { done: 0, total: 0 }
      : { done: findNode(nodes, id).done ? 1 : 0, total: 1 };
  }
  return children
    .map((child) => roadmapProgress(nodes, child.id))
    .reduce((sum, part) => ({ done: sum.done + part.done, total: sum.total + part.total }));
}

/** Насколько блок важен. Без отметки — обычный. */
export const ROADMAP_LEVELS = ["core", "later", "optional"] as const;
export type RoadmapLevel = (typeof ROADMAP_LEVELS)[number];

export function readLevel(value: unknown): RoadmapLevel | null {
  if (value === null || ROADMAP_LEVELS.includes(value as RoadmapLevel)) {
    return value as RoadmapLevel | null;
  }
  throw new RuleError(t("Неверный запрос"), 400);
}

export interface RoadmapItem extends RoadmapNode {
  title: string;
  note: string | null;
  level: RoadmapLevel | null;
  /** Общий у двух этапов, которые стоят рядом. */
  pairId: string | null;
  /** Тема стоит слева от этапа. На развилке сторону задаёт сам этап. */
  onLeft: boolean;
  /** Куда блок поставили на холсте: этап — на карте, остальное — от родителя. null — сам. */
  x: number | null;
  y: number | null;
}

/** Новый блок, в котором пока только название. */
export const EMPTY_NODE = { note: null, done: false, level: null, pairId: null, x: null, y: null };

/**
 * Ряды карты. Рядом стоят только соседние этапы одной пары: если их развели или один
 * удалили, каждый снова стоит отдельно.
 */
export function stageRows<T extends { pairId: string | null }>(stages: T[]): T[][] {
  const rows: T[][] = [];
  for (const stage of stages) {
    const row = rows.at(-1);
    if (stage.pairId !== null && row?.length === 1 && row[0].pairId === stage.pairId)
      row.push(stage);
    else rows.push([stage]);
  }
  return rows;
}

export function assertCanPair(nodes: RoadmapNode[], id: string, otherId: string) {
  const stages = [findNode(nodes, id), findNode(nodes, otherId)];
  if (id === otherId || stages.some(({ parentId }) => parentId !== null)) {
    throw new RuleError(t("Рядом можно поставить только два этапа"));
  }
}

export interface Roadmap {
  id: string;
  title: string;
  emoji: string | null;
  /** Вкладка в делах, собранная из карты. */
  listId: string | null;
  /** Соседние блоки идут в том порядке, который выбрал человек. */
  nodes: RoadmapItem[];
}

/** Карта в общем списке. */
export interface RoadmapCard extends Omit<Roadmap, "nodes" | "listId"> {
  done: number;
  total: number;
  /** Этапы по порядку: название и изученная доля. */
  stages: { title: string; part: number }[];
}

/** Правка, которую видно сразу, до ответа сервера. Повторное применение ничего не меняет. */
export type RoadmapChange = (map: Roadmap) => Roadmap;

export const withNode =
  (node: RoadmapItem): RoadmapChange =>
  (map) =>
    map.nodes.some(({ id }) => id === node.id) ? map : { ...map, nodes: [...map.nodes, node] };

export const withNodePatch =
  (id: string, patch: Partial<RoadmapItem>): RoadmapChange =>
  (map) => ({
    ...map,
    nodes: map.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
  });

export const withoutNode =
  (id: string): RoadmapChange =>
  (map) => {
    const gone = new Set([id]);
    // Уровней всего три, поэтому двух проходов хватает.
    for (let pass = 1; pass < MAX_ROADMAP_DEPTH; pass++) {
      for (const node of map.nodes) if (node.parentId && gone.has(node.parentId)) gone.add(node.id);
    }
    return { ...map, nodes: map.nodes.filter((node) => !gone.has(node.id)) };
  };

export const withNodeOrder =
  (ids: string[]): RoadmapChange =>
  (map) => {
    const place = new Map(ids.map((id, index) => [id, index]));
    const moved = map.nodes
      .filter((node) => place.has(node.id))
      .toSorted((a, b) => place.get(a.id)! - place.get(b.id)!);
    return { ...map, nodes: [...map.nodes.filter((node) => !place.has(node.id)), ...moved] };
  };

export const withPair =
  (ids: [string, string]): RoadmapChange =>
  (map) => ({
    ...map,
    nodes: map.nodes.map((node) => (ids.includes(node.id) ? { ...node, pairId: ids[0] } : node)),
  });

export const withoutPair =
  (pairId: string): RoadmapChange =>
  (map) => ({
    ...map,
    nodes: map.nodes.map((node) => (node.pairId === pairId ? { ...node, pairId: null } : node)),
  });

/** Переносит блок под другой и расставляет соседей. Парой бывают только этапы. */
export const withMove =
  (id: string, parentId: string | null, onLeft: boolean, ids: string[]): RoadmapChange =>
  (map) =>
    withNodeOrder(ids)(
      withNodePatch(id, { parentId, onLeft, pairId: null, x: null, y: null })(map),
    );

/** Все блоки возвращаются туда, где их ставит раскладка. */
export const withoutPlaces: RoadmapChange = (map) => ({
  ...map,
  nodes: map.nodes.map((node) => ({ ...node, x: null, y: null })),
});

/** Блок и всё, что внутри него. */
export function branchOf<T extends RoadmapNode>(nodes: T[], id: string): T[] {
  return [
    findNode(nodes, id),
    ...childrenOf(nodes, id).flatMap((child) => branchOf(nodes, child.id)),
  ];
}

const MAX_PLACE = 100_000;

/** Место на холсте: два числа или ничего. */
export function readPlace(x: unknown, y: unknown): { x: number; y: number } | null {
  if (x == null && y == null) return null;
  if (![x, y].every((value) => typeof value === "number" && Math.abs(value) <= MAX_PLACE)) {
    throw new RuleError(t("Неверный запрос"), 400);
  }
  return { x: Math.round(x as number), y: Math.round(y as number) };
}
