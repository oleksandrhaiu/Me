import { describe, expect, it } from "vitest";
import { fromRoadmapSh, parseOutline, readRoadmapSlug } from "@/lib/rules/roadmap-import";
import { layoutRoadmap, NODE_SIZE } from "@/lib/rules/roadmap-layout";
import { EMPTY_NODE, readPlace, type RoadmapItem } from "@/lib/rules/roadmaps";

const tree = (text: string) =>
  parseOutline(text).map(({ title, parent }, _index, all) => [
    title,
    parent === null ? null : all[parent].title,
  ]);

describe("карта из текста", () => {
  it("понимает отступы, маркеры, заголовки и номера", () => {
    const expected = [
      ["Основы", null],
      ["Типы", "Основы"],
      ["Числа", "Типы"],
      ["Функции", null],
    ];
    expect(tree("Основы\n  - Типы\n    - Числа\nФункции")).toEqual(expected);
    expect(tree("Основы\n\tТипы\n\t\tЧисла\n\nФункции")).toEqual(expected);
    expect(tree("# Основы\n## Типы\n- Числа\n# Функции")).toEqual(expected);
    expect(tree("1. Основы\n1.1. Типы\n- Числа\n2. Функции")).toEqual(expected);
  });

  it("четвёртый уровень встаёт рядом с третьим", () => {
    expect(tree("А\n Б\n  В\n   Г\n  Д").slice(3)).toEqual([
      ["Г", "Б"],
      ["Д", "Б"],
    ]);
  });

  it("берёт галочки, обрезает длинное и не путает число в названии с номером", () => {
    const [done, open, long, plain] = parseOutline(
      `- [x] Готово\n- [ ] **Впереди**\n- ${"а".repeat(99)}\n- 3 способа`,
    );
    expect([done.done, open.done, open.title, plain.title]).toEqual([
      true,
      false,
      "Впереди",
      "3 способа",
    ]);
    expect(long.title).toHaveLength(80);
  });

  it("пустой текст и слишком большая карта не проходят", () => {
    expect(() => parseOutline("\n  \n- ")).toThrow("Не нашлось");
    expect(() => parseOutline("блок\n".repeat(401))).toThrow("не больше 400");
  });
});

describe("карта с roadmap.sh", () => {
  const block = (id: string, type: string, x: number, y: number, label = id, legend?: string) => ({
    id,
    type,
    position: { x, y },
    width: 100,
    height: 40,
    data: { label, legend: legend && { label: legend } },
  });
  const source = {
    nodes: [
      block("css", "topic", 0, 500, "CSS"),
      block("html", "topic", 0, 0, "HTML"),
      block("title", "title", 0, -100),
      block("forms", "subtopic", -300, 0, "Forms &  Inputs", "Personal Recommendation / Opinion"),
      // Без своей линии, но в одной рамке с тем, что связано с CSS, хотя HTML ближе.
      { ...block("box", "section", 200, 100), width: 300, height: 500 },
      block("grid", "subtopic", 300, 520),
      block("flex", "subtopic", 300, 120),
      block("lost", "subtopic", 120, 10),
    ],
    edges: [
      { source: "html", target: "css" },
      { source: "html", target: "forms" },
      { source: "css", target: "grid" },
    ],
  };

  it("темы становятся этапами сверху вниз, подтемы находят свою тему", () => {
    const nodes = fromRoadmapSh("frontend", source);
    expect(nodes.map(({ title, parent }) => [title, parent])).toEqual([
      ["HTML", null],
      ["CSS", null],
      ["Forms & Inputs", 0],
      ["lost", 0],
      ["flex", 1],
      ["grid", 1],
    ]);
    expect(nodes[2]).toMatchObject({
      onLeft: true,
      level: "core",
      note: "https://roadmap.sh/frontend/forms-inputs@forms",
    });
    expect(nodes[5].onLeft).toBe(false);
  });

  it("мусор вместо карты — понятная ошибка", () => {
    for (const bad of [null, {}, { nodes: "x" }, { nodes: [null] }]) {
      expect(() => fromRoadmapSh("x", bad)).toThrow("нет этапов");
    }
  });

  it("из ссылки берёт только имя карты", () => {
    expect(readRoadmapSlug(" https://roadmap.sh/frontend?r=1 ")).toBe("frontend");
    expect(readRoadmapSlug("git-github")).toBe("git-github");
    for (const bad of ["", "../login", "https://evil.com/x", "a b", "a".repeat(61)]) {
      expect(readRoadmapSlug(bad)).toBeNull();
    }
  });
});

describe("раскладка карты", () => {
  const item = (id: string, parentId: string | null, rest: Partial<RoadmapItem> = {}) => ({
    ...EMPTY_NODE,
    id,
    parentId,
    title: id,
    onLeft: false,
    ...rest,
  });

  it("блоки не накрывают друг друга", () => {
    const nodes = [
      item("a", null, { pairId: "p" }),
      item("b", null, { pairId: "p" }),
      item("c", null),
      ...["a", "b", "c"].flatMap((stage) =>
        [1, 2, 3, 4].flatMap((n) => [
          item(`${stage}${n}`, stage, { onLeft: n % 2 === 0 }),
          ...Array.from({ length: n }, (_, i) => item(`${stage}${n}.${i}`, `${stage}${n}`)),
        ]),
      ),
    ];
    const places = layoutRoadmap(nodes);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const boxes = nodes.map((node) => {
      let { x, y } = places.get(node.id)!;
      let depth = 0;
      for (let up = node.parentId; up; up = byId.get(up)!.parentId) {
        x += places.get(up)!.x;
        y += places.get(up)!.y;
        depth++;
      }
      return { x, y, ...NODE_SIZE[depth] };
    });
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }),
    );
  });

  it("сдвинутое руками остаётся на месте, пункты встают с его стороны", () => {
    const places = layoutRoadmap([
      item("stage", null, { x: 5, y: 7 }),
      item("topic", "stage", { x: -400, y: 0 }),
      item("point", "topic"),
    ]);
    expect(places.get("stage")).toEqual({ x: 5, y: 7 });
    expect(places.get("point")!.x).toBeLessThan(0);
  });

  it("место — два числа в пределах холста или ничего", () => {
    expect(readPlace(undefined, undefined)).toBeNull();
    expect(readPlace(1.4, -2.6)).toEqual({ x: 1, y: -3 });
    for (const bad of [
      [1, null],
      ["1", 2],
      [NaN, 0],
      [1e6, 0],
    ]) {
      expect(() => readPlace(bad[0], bad[1])).toThrow("Неверный запрос");
    }
  });
});
