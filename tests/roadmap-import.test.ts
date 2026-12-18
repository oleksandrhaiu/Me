import { describe, expect, it } from "vitest";
import { READY_CARDS } from "@/components/roadmaps/roadmaps-screen";
import { LOCALES } from "@/lib/i18n";
import { READY, readyMap } from "@/lib/ready";
import {
  findUpdates,
  fromRoadmapSh,
  parseOutline,
  parseReady,
  readRoadmapSlug,
  sourceSlug,
} from "@/lib/rules/roadmap-import";
import {
  layoutCompact,
  layoutRoadmap,
  NODE_SIZE,
  snapToNeighbours,
} from "@/lib/rules/roadmap-layout";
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

  it("стопка подтем целиком идёт к одной теме, той, что напротив", () => {
    const nodes = fromRoadmapSh("frontend", {
      nodes: [
        block("Hosting", "topic", 0, 0),
        block("Framework", "topic", 0, 200),
        ...["React", "Vue", "Solid"].map((name, n) => block(name, "subtopic", -300, 70 + n * 44)),
      ],
    });
    expect(nodes.slice(2).map(({ parent }) => nodes[parent!].title)).toEqual([
      "Framework",
      "Framework",
      "Framework",
    ]);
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

  it.each([
    ["просторная", layoutRoadmap],
    ["компактная", layoutCompact],
  ])("%s: блоки не накрывают друг друга", (_name, layout) => {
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
    const places = layout(nodes);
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

  it("компактная идёт змейкой: следующий этап всегда рядом или прямо под прошлым", () => {
    const nodes = Array.from({ length: 11 }, (_, n) => item(String(n), null));
    const places = nodes.map(({ id }) => layoutCompact(nodes).get(id)!);
    expect(new Set(places.map(({ y }) => y)).size).toBeGreaterThan(1);
    places.slice(1).forEach((place, index) => {
      const before = places[index];
      expect((place.x === before.x) !== (place.y === before.y)).toBe(true);
    });
    expect(layoutCompact([])).toEqual(new Map());
  });

  it("магнит равняет по соседу, а без соседей — по сетке", () => {
    const box = { width: 100, height: 40 };
    const near = snapToNeighbours({ x: 204, y: 93, ...box }, [{ x: 200, y: 400, ...box }]);
    expect(near).toEqual({ x: 200, y: 98, guides: { x: 250, y: null } });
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

describe("наши готовые карты", () => {
  const maps = (["frontend", "backend"] as const).flatMap((key) =>
    LOCALES.map((locale) => [key, locale] as const),
  );
  it.each(maps)("%s, %s: у каждой темы есть заметка, ссылки и этапы целы", (key, locale) => {
    const map = readyMap(key, locale);
    const lines = (text: string) => text.split("\n").length;
    expect(lines(READY[key].text[locale])).toBe(lines(READY[key].text.ru));
    if (locale === "en") expect(map.text).not.toMatch(/[а-яё]/i);
    if (locale !== "ru") expect(map.text).not.toMatch(/[ыэёъ]|\/ru\/|\/ru\.|hl=ru|#ru/);
    const nodes = parseReady(map.slug, map.text);
    const stages = nodes.filter(({ parent }) => parent === null);
    expect(READY_CARDS.find(({ id }) => id === key)).toMatchObject({
      emoji: map.emoji,
      stages: stages.length,
    });
    expect(sourceSlug(nodes)).toBe(map.slug);
    for (const node of nodes) {
      expect(node.title.length).toBeLessThanOrEqual(80);
      expect(node.title).not.toMatch(/[|@!+?*]/);
      expect(node.note, node.title).toMatch(/^[А-ЯЁІЇЄA-Za-zа-яёіїє]/);
      expect(node.note).not.toMatch(/\||(^|\s)@/);
      const depth = (at: number | null): number => (at === null ? 0 : 1 + depth(nodes[at].parent));
      expect(depth(node.parent)).toBeLessThan(3);
    }
  });

  it("находит новое на roadmap.sh, а переименованное узнаёт по ссылке", () => {
    const link = (key: string) => `https://roadmap.sh/x/t@${key}`;
    const known = [
      { id: "1", parentId: null, title: "Вёрстка", note: `Моё\n\n${link("html")}` },
      { id: "2", parentId: "1", title: "Forms", note: null },
    ];
    const item = (key: string, parent: number | null) => ({
      title: key,
      parent,
      note: link(key),
      level: null,
      onLeft: false,
      done: false,
    });
    const source = [
      item("html", null),
      item("ai", null),
      item("forms", 0),
      item("seo", 0),
      item("mcp", 1),
    ];
    const found = findUpdates(known, source);
    expect(found.map(({ key, parentId, parentKey }) => [key, parentId, parentKey])).toEqual([
      ["ai", null, null],
      ["seo", "1", null],
      ["mcp", null, "ai"],
    ]);
  });
});
