import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { MAX_ROADMAP_DEPTH, MAX_ROADMAP_NODES, type RoadmapLevel } from "./roadmaps";

export const MAX_OUTLINE = 30_000;
const MAX_TITLE = 80;

/** Блок новой карты. Родитель — номер блока в этом же списке, он всегда стоит раньше. */
export interface ImportedNode {
  title: string;
  parent: number | null;
  note: string | null;
  level: RoadmapLevel | null;
  onLeft: boolean;
  done: boolean;
}

const cut = (title: string) =>
  title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1).trimEnd()}…` : title;

function checked(nodes: ImportedNode[]): ImportedNode[] {
  if (nodes.length === 0) throw new RuleError(t("Не нашлось ни одного этапа"), 422);
  if (nodes.length > MAX_ROADMAP_NODES) {
    throw new RuleError(t("В карте не больше {0} блоков", MAX_ROADMAP_NODES), 422);
  }
  return nodes;
}

const HEADING = /^(#{1,6})\s+/;
const BULLET = /^[-*+•–—]\s+/;
const NUMBER = /^(\d+(?:\.\d+)*)[.)]\s+|^(\d+(?:\.\d+)+)\s+/;
const CHECKBOX = /^\[([ xXхХ])\]\s+/;

/**
 * Карта из текста: строка — блок, вложенность по заголовкам, отступам и маркерам. Глубже
 * третьего уровня строки встают рядом с пунктами.
 */
export function parseOutline(text: string): ImportedNode[] {
  const nodes: ImportedNode[] = [];
  const above: { weight: number; index: number }[] = [];
  const sides = new Map<number, number>();

  for (const line of text.split(/\r?\n/)) {
    let title = line.trim();
    if (!title) continue;
    const heading = HEADING.exec(title);
    let weight: number;
    if (heading) {
      weight = heading[1].length;
      title = title.slice(heading[0].length);
    } else {
      const indent = line.replace(/\t/g, "    ").search(/\S/);
      weight = 10 + indent;
      const mark = BULLET.exec(title) ?? NUMBER.exec(title);
      if (mark) {
        // «1.2» глубже, чем «1», а маркер глубже строки без него.
        const number = mark[1] ?? mark[2];
        weight += number ? 0.1 + number.split(".").length * 0.1 : 0.9;
        title = title.slice(mark[0].length);
      }
    }
    const box = CHECKBOX.exec(title);
    if (box) title = title.slice(box[0].length);
    title = title.replace(/\*\*|__|`/g, "").trim();
    // Пустые маркеры и черты «---» — не блоки.
    if (!/[\p{L}\p{N}]/u.test(title)) continue;

    while (above.length > 0 && above.at(-1)!.weight >= weight) above.pop();
    const parent = above[Math.min(above.length, MAX_ROADMAP_DEPTH - 1) - 1]?.index ?? null;
    const place = parent === null ? 0 : (sides.get(parent) ?? 0);
    if (parent !== null) sides.set(parent, place + 1);
    above.push({ weight, index: nodes.length });
    nodes.push({
      title: cut(title),
      parent,
      note: null,
      level: null,
      onLeft: parent !== null && nodes[parent].parent === null && place % 2 === 1,
      done: !!box && box[1] !== " ",
    });
  }
  return checked(nodes);
}

interface SourceNode {
  id: string;
  type: string;
  title: string;
  legend: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

type Area = Pick<SourceNode, "x" | "y" | "width" | "height">;

type Raw = Record<string, unknown> | null | undefined;
const list = (value: unknown): Raw[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

function readSource(raw: Raw): SourceNode {
  const data = raw?.data as Raw;
  const position = raw?.position as Raw;
  return {
    id: text(raw?.id),
    type: text(raw?.type),
    title: text(data?.label),
    legend: text((data?.legend as Raw)?.label),
    x: number(position?.x),
    y: number(position?.y),
    width: number(raw?.width),
    height: number(raw?.height),
  };
}

const LEVELS: [RegExp, RoadmapLevel][] = [
  [/personal recommendation|beginner|start here/i, "core"],
  [/intermediate|advanced/i, "later"],
  [/alternative|optional|not strict/i, "optional"],
];

const centre = ({ x, y, width, height }: SourceNode) => ({ x: x + width / 2, y: y + height / 2 });
/** Зазор между прямоугольниками. Касаются или пересекаются — ноль. */
const gap = (a: Area, b: Area) =>
  Math.hypot(
    Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width),
    Math.max(0, a.y - b.y - b.height, b.y - a.y - a.height),
  );
/** Подтемы одной стопки стоят почти вплотную друг под другом. */
const STACK_GAP = 14;
const stacked = (a: Area, b: Area) => Math.abs(a.x - b.x) < STACK_GAP && gap(a, b) < STACK_GAP;

const holds = (box: SourceNode, node: SourceNode) => {
  const { x, y } = centre(node);
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
};

/**
 * Карта с roadmap.sh: их темы становятся этапами, а подтемы — темами. Линии у них есть не везде,
 * тогда подтема идёт к теме своей рамки, а без рамки — к ближайшей от своей стопки.
 */
export function fromRoadmapSh(slug: string, source: unknown): ImportedNode[] {
  const all = list((source as Raw)?.nodes).map(readSource);
  const topics = all
    .filter(({ type, title }) => type === "topic" && title)
    .toSorted((a, b) => a.y - b.y || a.x - b.x);
  const subtopics = all.filter(({ type, title }) => type === "subtopic" && title);
  const sections = all.filter(({ type }) => type === "section");
  if (topics.length === 0) throw new RuleError(t("В этой карте нет этапов"), 422);

  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const links = new Map<string, Set<string>>();
  for (const edge of list((source as Raw)?.edges)) {
    const [from, to] = [text(edge?.source), text(edge?.target)];
    for (const [a, b] of [
      [from, to],
      [to, from],
    ]) {
      const known = links.get(a);
      if (known) known.add(b);
      else links.set(a, new Set([b]));
    }
  }
  const linkedTopic = (id: string) => {
    for (const other of links.get(id) ?? []) if (topicById.has(other)) return topicById.get(other);
  };
  /** Вся стопка, в которой стоит подтема: у неё одна общая тема. */
  const stackOf = (node: SourceNode) => {
    const stack = [node];
    for (const member of stack) {
      for (const other of subtopics) {
        if (!stack.includes(other) && stacked(member, other)) stack.push(other);
      }
    }
    return stack;
  };
  const nearest = (node: SourceNode) => {
    const stack = stackOf(node);
    for (const member of stack) {
      const topic = linkedTopic(member.id);
      if (topic) return topic;
    }
    const far = (topic: SourceNode) => Math.min(...stack.map((member) => gap(topic, member)));
    return topics.reduce((best, topic) => (far(topic) < far(best) ? topic : best));
  };
  const homeOf = (node: SourceNode) => {
    const own = linkedTopic(node.id);
    if (own) return own;
    const box = sections
      .filter((section) => holds(section, node))
      .toSorted((a, b) => a.width * a.height - b.width * b.height)[0];
    if (!box) return nearest(node);
    const neighbour = subtopics.find((other) => holds(box, other) && linkedTopic(other.id));
    return (
      linkedTopic(box.id) ??
      (neighbour && linkedTopic(neighbour.id)) ??
      topics.find((topic) => holds(box, topic)) ??
      nearest(node)
    );
  };

  const block = (node: SourceNode, parent: number | null, onLeft: boolean): ImportedNode => ({
    title: cut(node.title),
    parent,
    // Материалы не копируем: они открываются по ссылке.
    note: `https://roadmap.sh/${slug}/${
      node.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "topic"
    }@${node.id}`,
    level: LEVELS.find(([pattern]) => pattern.test(node.legend))?.[1] ?? null,
    onLeft,
    done: false,
  });
  const nodes = topics.map((topic) => block(topic, null, false));
  const place = new Map(topics.map(({ id }, index) => [id, index]));
  for (const node of subtopics.toSorted((a, b) => a.y - b.y || a.x - b.x)) {
    const home = homeOf(node);
    nodes.push(block(node, place.get(home.id)!, centre(node).x < centre(home).x));
  }
  return checked(nodes);
}

/** Имя карты из ссылки или того, что вписали: «roadmap.sh/frontend» или «frontend». */
export function readRoadmapSlug(value: string): string | null {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^(www\.)?roadmap\.sh\//, "")
    .replace(/[/?#].*$/, "");
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 60 ? slug : null;
}

const MARKS: Record<string, RoadmapLevel> = { "*": "core", "+": "later", "?": "optional" };

/**
 * Наша готовая карта. Строка: «# этап», «- тема» или с отступом «- пункт», дальше через черту
 * заметка и ссылки. Перед названием «!» — нужно всем, «*» — практика, «+» — можно позже, «?» — по желанию.
 * «@имя@номер» — та же тема на roadmap.sh: по ней карта сверяется с их обновлениями.
 */
export function parseReady(slug: string, text: string): ImportedNode[] {
  const nodes: ImportedNode[] = [];
  const last: number[] = [];
  for (const line of text.split("\n")) {
    const depth = line.startsWith("#") ? 0 : line.startsWith(" ") ? 2 : 1;
    const [head, about = "", links = ""] = line.split(" | ");
    const [, mark, title] = /^\s*[#-]\s*([!+?*]?)(.+)$/.exec(head)!;
    // У этапа ссылок нет, метка roadmap.sh стоит сразу после заметки или вместо неё.
    const parts = [about, links].flatMap((part) =>
      /^(https?:|@)/.test(part) ? part.split(" ") : [],
    );
    const urls = parts.map((part) =>
      part.startsWith("@") ? `https://roadmap.sh/${slug}/${part.slice(1)}` : part,
    );
    const note = /^(https?:|@)/.test(about) ? "" : about;
    const parent = depth === 0 ? null : last[depth - 1];
    const place = nodes.filter((node) => node.parent === parent).length;
    last[depth] = nodes.length;
    nodes.push({
      title: title.trim(),
      parent,
      note: [note, urls.join("\n")].filter(Boolean).join("\n\n") || null,
      level: MARKS[mark] ?? null,
      onLeft: depth === 1 && place % 2 === 1,
      done: false,
    });
  }
  return checked(nodes);
}

const SOURCE_LINK = /https:\/\/roadmap\.sh\/([a-z0-9-]+)\/[a-z0-9-]+@([\w-]+)/;
const sourceOf = (note: string | null) => SOURCE_LINK.exec(note ?? "");

/** С какой картой roadmap.sh сверять эту. null — она не оттуда. */
export function sourceSlug(nodes: { note: string | null }[]): string | null {
  const counts = new Map<string, number>();
  for (const { note } of nodes) {
    const slug = sourceOf(note)?.[1];
    if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export interface SourceUpdate {
  /** Номер темы на roadmap.sh. */
  key: string;
  title: string;
  note: string | null;
  level: RoadmapLevel | null;
  onLeft: boolean;
  /** Куда встанет: блок этой карты или такой же новый этап. Оба null — сама этап. */
  parentId: string | null;
  parentKey: string | null;
  /** Название этого места. */
  place: string | null;
}

type Known = { id: string; parentId: string | null; title: string; note: string | null };

/** Что есть на roadmap.sh, а в этой карте нет. Переименованное узнаём по номеру в ссылке. */
export function findUpdates(nodes: Known[], source: ImportedNode[]): SourceUpdate[] {
  const byKey = new Map<string, Known>();
  const byTitle = new Map<string, Known>();
  for (const node of nodes) {
    const key = sourceOf(node.note)?.[2];
    if (key) byKey.set(key, node);
    byTitle.set(node.title.toLowerCase(), node);
  }
  const keyOf = (node: ImportedNode) => sourceOf(node.note)?.[2] ?? node.title;
  const same = (node: ImportedNode) =>
    byKey.get(keyOf(node)) ?? byTitle.get(node.title.toLowerCase());
  const depthOf = (node: Known): number => {
    const parent = nodes.find(({ id }) => id === node.parentId);
    return parent ? depthOf(parent) + 1 : 1;
  };

  return source
    .filter((node) => !same(node))
    .map((node) => {
      const above = node.parent === null ? null : source[node.parent];
      let home = above && same(above);
      // Пункт внутрь пункта не положить, встаёт рядом.
      if (home && depthOf(home) >= MAX_ROADMAP_DEPTH) {
        home = nodes.find(({ id }) => id === home!.parentId);
      }
      return {
        key: keyOf(node),
        title: node.title,
        note: node.note,
        level: node.level,
        onLeft: node.onLeft,
        parentId: home?.id ?? null,
        parentKey: above && !home ? keyOf(above) : null,
        place: home?.title ?? above?.title ?? null,
      };
    });
}
