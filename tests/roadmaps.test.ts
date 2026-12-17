import { describe, expect, it } from "vitest";
import {
  assertCanAddNode,
  assertCanMarkNode,
  assertCanPair,
  assertNodeOrder,
  canMoveNode,
  MAX_ROADMAP_NODES,
  nodeDepth,
  readLevel,
  roadmapProgress,
  stageRows,
  withMove,
  withNode,
  withNodeOrder,
  withNodePatch,
  withoutNode,
  withoutPair,
  withPair,
  type Roadmap,
  type RoadmapNode,
} from "@/lib/rules/roadmaps";

const node = (id: string, parentId: string | null = null, done = false): RoadmapNode => ({
  id,
  parentId,
  done,
});

// Основы → роутеры; интеграции → база → алхимия, миграции; тесты без вложенных.
const MAP = [
  node("basics"),
  node("routers", "basics", true),
  node("integrations"),
  node("database", "integrations"),
  node("alchemy", "database", true),
  node("migrations", "database"),
  node("tests"),
];

describe("карты", () => {
  it("вкладывает не глубже трёх уровней", () => {
    expect(["basics", "database", "alchemy"].map((id) => nodeDepth(MAP, id))).toEqual([1, 2, 3]);
    expect(() => assertCanAddNode(MAP, null)).not.toThrow();
    expect(() => assertCanAddNode(MAP, "database")).not.toThrow();
    expect(() => assertCanAddNode(MAP, "alchemy")).toThrow("Глубже вложить нельзя");
    expect(() => assertCanAddNode(MAP, "чужой")).toThrow("Блок не найден");
  });

  it("ограничивает число блоков", () => {
    const full = Array.from({ length: MAX_ROADMAP_NODES }, (_, index) => node(String(index)));
    expect(() => assertCanAddNode(full.slice(1), null)).not.toThrow();
    expect(() => assertCanAddNode(full, null)).toThrow(/не больше 400/);
  });

  it("отмечает только блоки без вложенных", () => {
    expect(() => assertCanMarkNode(MAP, "tests")).not.toThrow();
    expect(() => assertCanMarkNode(MAP, "migrations")).not.toThrow();
    expect(() => assertCanMarkNode(MAP, "database")).toThrow("Отметь то, что внутри");
    expect(() => assertCanMarkNode(MAP, "чужой")).toThrow("Блок не найден");
  });

  it("считает прогресс по блокам без вложенных", () => {
    expect(roadmapProgress(MAP)).toEqual({ done: 2, total: 4 });
    expect(roadmapProgress(MAP, "integrations")).toEqual({ done: 1, total: 2 });
    expect(roadmapProgress(MAP, "routers")).toEqual({ done: 1, total: 1 });
    expect(roadmapProgress([])).toEqual({ done: 0, total: 0 });
    // Старая отметка на блоке, в который потом вложили другой, не считается.
    expect(roadmapProgress([node("a", null, true), node("b", "a")])).toEqual({ done: 0, total: 1 });
  });

  it("принимает порядок, только если в нём все соседи по разу", () => {
    const order = (ids: string[], parent: string | null = null) => () =>
      assertNodeOrder(MAP, parent, ids);
    expect(order(["tests", "basics", "integrations"])).not.toThrow();
    expect(order(["migrations", "alchemy"], "database")).not.toThrow();
    expect(order(["tests", "basics"])).toThrow("Карта изменилась");
    expect(order(["tests", "basics", "basics"])).toThrow("Карта изменилась");
    expect(order(["tests", "basics", "routers"])).toThrow("Карта изменилась");
  });
});

const EMPTY = { note: null, level: null, pairId: null, onLeft: false, x: null, y: null };

describe("правки карты до ответа сервера", () => {
  const map: Roadmap = {
    id: "m",
    title: "FastAPI",
    emoji: null,
    listId: null,
    nodes: MAP.map((item) => ({ ...item, ...EMPTY, title: item.id })),
  };
  const ids = ({ nodes }: Roadmap) => nodes.map(({ id }) => id);

  it("повторное применение ничего не меняет", () => {
    const changes = [
      withNode({ ...node("deploy"), ...EMPTY, title: "Деплой" }),
      withNodePatch("tests", { done: true }),
      withNodeOrder(["tests", "basics", "integrations"]),
      withoutNode("routers"),
      withPair(["basics", "integrations"]),
      withoutPair("basics"),
      withMove("tests", "basics", true, ["tests", "routers"]),
    ];
    for (const change of changes) expect(change(change(map))).toEqual(change(map));
  });

  it("удаление забирает всё, что внутри", () => {
    expect(ids(withoutNode("integrations")(map))).toEqual(["basics", "routers", "tests"]);
    // Порядок блоков в массиве не важен.
    const reversed = { ...map, nodes: map.nodes.toReversed() };
    expect(ids(withoutNode("integrations")(reversed))).toEqual(["tests", "routers", "basics"]);
  });

  it("меняет порядок только внутри своего уровня", () => {
    const moved = withNodeOrder(["migrations", "alchemy"])(map);
    const level = (parentId: string | null) =>
      moved.nodes.filter((item) => item.parentId === parentId).map(({ id }) => id);
    expect(level("database")).toEqual(["migrations", "alchemy"]);
    expect(level(null)).toEqual(["basics", "integrations", "tests"]);
  });
});

describe("развилки и важность", () => {
  const rows = (...stages: [string, string | null][]) =>
    stageRows(stages.map(([id, pairId]) => ({ id, pairId }))).map((row) => row.map(({ id }) => id));

  it("рядом стоят только соседние этапы одной пары", () => {
    expect(rows(["a", null], ["b", "p"], ["c", "p"], ["d", null])).toEqual([["a"], ["b", "c"], ["d"]]);
    // Поменяли местами внутри пары, развели, удалили второй, две пары подряд.
    expect(rows(["c", "p"], ["b", "p"])).toEqual([["c", "b"]]);
    expect(rows(["b", "p"], ["a", null], ["c", "p"])).toEqual([["b"], ["a"], ["c"]]);
    expect(rows(["a", null], ["c", "p"])).toEqual([["a"], ["c"]]);
    expect(rows(["a", "p"], ["b", "p"], ["c", "q"], ["d", "q"])).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("в пару встают только два разных этапа", () => {
    expect(() => assertCanPair(MAP, "basics", "tests")).not.toThrow();
    expect(() => assertCanPair(MAP, "basics", "basics")).toThrow("только два этапа");
    expect(() => assertCanPair(MAP, "basics", "database")).toThrow("только два этапа");
    expect(() => assertCanPair(MAP, "basics", "чужой")).toThrow("Блок не найден");
  });

  it("важность — одна из трёх или никакая", () => {
    expect(["core", "later", "optional", null].map(readLevel)).toEqual(["core", "later", "optional", null]);
    expect(() => readLevel("срочно")).toThrow("Неверный запрос");
  });
});

describe("перенос блока", () => {
  it("вложенное должно поместиться в три уровня", () => {
    expect(canMoveNode(MAP, "tests", "basics")).toBe(true);
    expect(canMoveNode(MAP, "tests", "database")).toBe(true);
    expect(canMoveNode(MAP, "tests", "alchemy")).toBe(false);
    expect(canMoveNode(MAP, "database", "basics")).toBe(true);
    expect(canMoveNode(MAP, "integrations", "basics")).toBe(false);
    expect(canMoveNode(MAP, "database", null)).toBe(true);
  });

  it("нельзя перенести блок в самого себя или в то, что внутри него", () => {
    expect(canMoveNode(MAP, "integrations", "integrations")).toBe(false);
    expect(canMoveNode(MAP, "database", "alchemy")).toBe(false);
    expect(() => canMoveNode(MAP, "tests", "чужой")).toThrow("Блок не найден");
  });

  it("встаёт на выбранное место и выходит из пары", () => {
    const nodes = MAP.map((item) => ({ ...item, ...EMPTY, title: item.id, pairId: "p" }));
    const moved = withMove("tests", "basics", true, ["tests", "routers"])({ id: "m", title: "", emoji: null, listId: null, nodes });
    expect(moved.nodes.filter(({ parentId }) => parentId === "basics").map(({ id }) => id)).toEqual(["tests", "routers"]);
    expect(moved.nodes.find(({ id }) => id === "tests")).toMatchObject({ pairId: null, onLeft: true });
  });
});
